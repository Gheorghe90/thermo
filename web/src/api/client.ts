import type { HistoryRange, Json, LoginResponse, MenuItem, MenuType, Module, ModuleDataRaw, Schedule, StatisticsRaw, Zone } from './types';
import { scheduleToRaw } from './parse';
import { t } from '@/lib/i18n';

/** Calls go to this site's /api function, which forwards them to emodul.eu/api/v1 (no CORS problem). */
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
    throw new ApiError(t('No internet connection.'));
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
    throw new ApiError(t('Wrong username or password.'), status);
  }
  return { userId: String(r.user_id), token: r.token, username };
}

/** All calls that need a signed-in user. */
export function api(session: Session) {
  const u = `users/${session.userId}`;

  const check = (r: { status: number; json: Json | null }) => {
    const err = (r.json as { error?: string } | null)?.error;
    // eModul answers changes on its public demo account with 401 "Demo account." – that's not an expired session.
    if (r.status === 401 && err === 'Demo account.') {
      throw new ApiError(t("The demo account is read-only, so changes aren't saved."), 401);
    }
    if (r.status === 401) throw new AuthError(t('Your session expired. Please sign in again.'), 401);
    if (r.status < 200 || r.status >= 300) {
      throw new ApiError(err && err.length < 120 ? `eModul: ${err}` : t('eModul error ({n}).', { n: r.status }), r.status);
    }
    return r.json;
  };

  const call = async (path: string, method = 'GET', body?: object) => check(await send(path, method, body, session.token));

  const setMode = (udid: string, z: Zone, mode: string, celsius: number, minutes: number) =>
    call(`${u}/modules/${udid}/zones`, 'POST', {
      mode: {
        id: z.modeId, parentId: z.id, mode,
        constTempTime: minutes, setTemperature: Math.round(celsius * 10), scheduleIndex: 0,
      },
    });

  /** Any period: loads every calendar month it touches and keeps only the points in between. */
  const statisticsBetween = async (udid: string, from: Date, to: Date): Promise<StatisticsRaw> => {
    const months: Date[] = [];
    for (let d = new Date(from.getFullYear(), from.getMonth(), 1); d <= to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      months.push(d);
    }
    const parts = (await Promise.all(months.map((d) =>
      call(`modules/${udid}/statistics/linear/range/month?month=${d.getMonth() + 1}&year=${d.getFullYear()}`),
    ))) as unknown as StatisticsRaw[];
    return between(parts, from, to);
  };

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
      if (c === -1) throw new ApiError(t("That code isn't valid. Generate a new one on the controller."));
      throw new ApiError(r?.message || t('Registration failed. Try a new code.'));
    },

    /** Asks the controller to resend its data. Allowed once every 15 minutes. */
    async forceSync(udid: string) {
      const r = await send(`${u}/modules/${udid}/force_data_sync`, 'POST', undefined, session.token);
      if (r.status === 406) {
        const wait = (r.json as { time?: number } | null)?.time ?? 15;
        throw new ApiError(t('You can refresh again in {n} min.', { n: wait }), 406);
      }
      check(r);
    },

    /**
     * "day" and "week" are rolling periods (eModul ignores dates for them). "month" is a calendar month
     * and needs ?month=1-12&year=, so "Month" fetches this month and last month and keeps the last 30 days.
     */
    async statistics(udid: string, range: HistoryRange): Promise<StatisticsRaw> {
      if (range !== 'month') return (await call(`modules/${udid}/statistics/linear/range/${range}`)) as unknown as StatisticsRaw;
      const to = new Date();
      return statisticsBetween(udid, new Date(to.getTime() - 30 * 86_400_000), to);
    },

    statisticsBetween,

    /** A room's own weekly schedule. Saving it also makes the room follow it. */
    saveLocalSchedule: (udid: string, z: Zone, s: Schedule) =>
      call(`${u}/modules/${udid}/zones/${z.id}/local_schedule`, 'POST', { modeId: z.modeId, schedule: scheduleToRaw(s) }),
    /** A shared schedule (index 0-4): saves it and makes this room follow it. */
    saveGlobalSchedule: (udid: string, z: Zone, s: Schedule, name?: string) =>
      call(`${u}/modules/${udid}/zones/${z.id}/global_schedule`, 'POST', {
        setInZones: [{ zoneId: z.id, modeId: z.modeId }],
        ...(name ? { scheduleName: name.slice(0, 40) } : {}),
        schedule: scheduleToRaw(s),
      }),

    /** Controller menu: MU user, MI installer, MS service, MP manufacturer. Empty if the controller has none. */
    async menu(udid: string, type: MenuType): Promise<MenuItem[]> {
      const r = (await call(`${u}/modules/${udid}/menu/${type}`)) as { data?: { elements?: MenuItem[] } } | null;
      return r?.data?.elements ?? [];
    },
    setMenu: (udid: string, type: MenuType, id: number, body: Record<string, number>) =>
      call(`${u}/modules/${udid}/menu/${type}/ido/${id}`, 'POST', body),

    renameModule: (udid: string, name: string) => call(`${u}/modules/${udid}/info/data`, 'PUT', { module_name: name }),
    setAlertEmail: (udid: string, email: string) => call(`${u}/modules/${udid}/notifications/email`, 'PUT', { email }),
    removeModule: (udid: string) => call(`${u}/modules/${udid}`, 'DELETE'),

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

/** Merges statistics responses and keeps only points between two dates (x is yyyyMMddHHmm, local time). */
export function between(parts: StatisticsRaw[], from: Date, to: Date): StatisticsRaw {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}`;
  const lo = stamp(from), hi = stamp(to);
  const history: NonNullable<NonNullable<StatisticsRaw['data']>['history']> = {};
  for (const part of parts) {
    for (const [key, points] of Object.entries(part?.data?.history ?? {})) {
      (history[key] ??= []).push(...points.filter((p) => p.x >= lo && p.x <= hi));
    }
  }
  for (const key of Object.keys(history)) history[key].sort((a, b) => a.x.localeCompare(b.x));
  return { data: { history } };
}
