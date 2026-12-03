import type { HistoryRange, Json, LoginResponse, Module, ModuleDataRaw, StatisticsRaw, Zone } from './types';

/** Calls go to our own Worker, which forwards them to emodul.eu/api/v1 (no CORS problem). */
const BASE = '/api/';

export interface Session {
  userId: string;
  token: string;
  username: string;
}

export class ApiError extends Error {
  constructor(message: string, public status = 0) {
    super(message);
  }
}

/** Thrown when the token is no longer valid; the app sends the user back to sign in. */
export class AuthError extends ApiError {}

async function send(path: string, method: string, body?: object, token?: string) {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('No internet connection.');
  }
  const text = await res.text();
  let json: Json | null = null;
  try {
    json = text ? (JSON.parse(text) as Json) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

export async function login(username: string, password: string): Promise<Session> {
  const { status, json } = await send('authentication', 'POST', { username, password });
  const r = json as unknown as LoginResponse | null;
  if (status !== 200 || !r?.authenticated || r.user_id == null || !r.token) {
    throw new ApiError('Wrong username or password.', status);
  }
  return { userId: String(r.user_id), token: r.token, username };
}

/** All calls that need a signed-in user. */
export function api(session: Session) {
  const u = `users/${session.userId}`;

  const call = async (path: string, method = 'GET', body?: object) => {
    const r = await send(path, method, body, session.token);
    if (r.status === 401) throw new AuthError('Your session expired. Please sign in again.', 401);
    if (r.status < 200 || r.status >= 300) throw new ApiError(`eModul error (${r.status}).`, r.status);
    return r.json;
  };

  const setMode = (udid: string, z: Zone, mode: string, celsius: number, minutes: number) =>
    call(`${u}/modules/${udid}/zones`, 'POST', {
      mode: {
        id: z.modeId, parentId: z.id, mode,
        constTempTime: minutes, setTemperature: Math.round(celsius * 10), scheduleIndex: 0,
      },
    });

  return {
    modules: async () => (await call(`${u}/modules`)) as unknown as Module[],
    moduleData: async (udid: string) => (await call(`${u}/modules/${udid}`)) as unknown as ModuleDataRaw,
    setDefault: (udid: string) => call(`${u}/modules/${udid}/default`, 'PUT'),

    /** Permanent constant temperature. */
    setTemperature: (udid: string, z: Zone, celsius: number) => setMode(udid, z, 'constantTemp', celsius, 0),
    /** Temporary temperature; the controller goes back to its schedule after `minutes`. */
    boost: (udid: string, z: Zone, celsius: number, minutes: number) => setMode(udid, z, 'timeLimit', celsius, minutes),
    setZoneOn: (udid: string, z: Zone, on: boolean) =>
      call(`${u}/modules/${udid}/zones`, 'POST', { zone: { id: z.id, zoneState: on ? 'zoneOn' : 'zoneOff' } }),
    /** Name max 12 characters, icon 0-7. */
    renameZone: (udid: string, z: Zone, name: string, iconId: number) =>
      call(`${u}/modules/${udid}/zones/${z.id}`, 'PUT', {
        zones_id: z.id, description_id: z.descriptionId, name: name.slice(0, 12), icons_id: iconId,
      }),

    async registerModule(name: string, code: number, email?: string, notes?: string) {
      const r = (await call(`${u}/module/registration`, 'POST', {
        module_name: name,
        registration_code: code,
        notification_email: email?.trim() || undefined,
        additional_information: notes?.trim() || undefined,
      })) as { code?: number | string; status?: string; message?: string } | null;
      const c = Number(r?.code ?? (r?.status === 'success' ? 1 : 0));
      if (c === 1) return;
      if (c === -1) throw new ApiError("That code isn't valid. Generate a new one on the controller.");
      throw new ApiError(r?.message || 'Registration failed. Try a new code.');
    },

    /** Asks the controller to resend its data. Allowed once every 15 minutes. */
    async forceSync(udid: string) {
      const r = await send(`${u}/modules/${udid}/force_data_sync`, 'POST', undefined, session.token);
      if (r.status === 406) {
        const wait = (r.json as { time?: number } | null)?.time ?? 15;
        throw new ApiError(`You can refresh again in ${wait} min.`, 406);
      }
      if (r.status === 401) throw new AuthError('Your session expired. Please sign in again.', 401);
      if (r.status < 200 || r.status >= 300) throw new ApiError(`eModul error (${r.status}).`, r.status);
    },

    /**
     * "day" and "week" are rolling periods. "month" is a calendar month and needs ?month=1-12&year=,
     * so for "Month" we fetch this month and last month and keep the last 30 days.
     */
    async statistics(udid: string, range: HistoryRange): Promise<StatisticsRaw> {
      const path = `modules/${udid}/statistics/linear/range/${range}`;
      if (range !== 'month') return (await call(path)) as unknown as StatisticsRaw;
      const now = new Date();
      const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const month = (d: Date) => call(`${path}?month=${d.getMonth() + 1}&year=${d.getFullYear()}`) as Promise<unknown>;
      const parts = (await Promise.all([month(prev), month(now)])) as StatisticsRaw[];
      return lastDays(parts, 30, now);
    },
    translations: async (lang: string) =>
      (((await call(`i18n/${lang}`)) as { data?: Record<string, string> } | null)?.data ?? {}),
    alarms: async (udid: string, from: Date, to: Date) => {
      const d = (x: Date) => x.toISOString().slice(0, 10);
      return (await call(`${u}/modules/${udid}/alarm_history/from/${d(from)}/to/${d(to)}/type/all`)) as Json;
    },
    confirmAlarm: (udid: string, id: number) => call(`${u}/modules/${udid}/alarm_history`, 'POST', { id }),
  };
}

export type Api = ReturnType<typeof api>;

/** Merges statistics responses and keeps only points from the last `days` days (x is yyyyMMddHHmm). */
export function lastDays(parts: StatisticsRaw[], days: number, now = new Date()): StatisticsRaw {
  const from = new Date(now.getTime() - days * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const cutoff = `${from.getFullYear()}${pad(from.getMonth() + 1)}${pad(from.getDate())}${pad(from.getHours())}${pad(from.getMinutes())}`;
  const history: NonNullable<NonNullable<StatisticsRaw['data']>['history']> = {};
  for (const part of parts) {
    for (const [key, points] of Object.entries(part?.data?.history ?? {})) {
      (history[key] ??= []).push(...points.filter((p) => p.x >= cutoff));
    }
  }
  for (const key of Object.keys(history)) history[key].sort((a, b) => a.x.localeCompare(b.x));
  return { data: { history } };
}
