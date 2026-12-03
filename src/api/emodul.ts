import type { HistoryRange, Json, LoginResponse, Module, ModuleDataRaw, StatisticsRaw, Zone } from './types';

export const BASE_URL = 'https://emodul.eu/api/v1/';

export interface Session {
  userId: string;
  token: string;
  username: string;
  password: string;
}

export class EmodulError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

/** Thin client for the eModul REST API. Native apps call it directly (browsers are blocked by CORS). */
export class EmodulClient {
  session: Session | null = null;

  async login(username: string, password: string): Promise<Session> {
    const { status, body } = await this.send('authentication', 'POST', { username, password });
    const r = body as unknown as LoginResponse | null;
    if (status !== 200 || !r?.authenticated || r.user_id == null || !r.token) {
      throw new EmodulError('Wrong username or password.', status);
    }
    this.session = { userId: String(r.user_id), token: r.token, username, password };
    return this.session;
  }

  private get uid() {
    if (!this.session) throw new EmodulError('Please sign in again.', 401);
    return this.session.userId;
  }

  // ----- Controllers -----

  modules = () => this.get<Module[]>(`users/${this.uid}/modules`);
  moduleData = (udid: string) => this.get<ModuleDataRaw>(`users/${this.uid}/modules/${udid}`);
  setDefault = (udid: string) => this.call(`users/${this.uid}/modules/${udid}/default`, 'PUT');
  renameModule = (udid: string, name: string) =>
    this.call(`users/${this.uid}/modules/${udid}/info/data`, 'PUT', { module_name: name });

  async registerModule(name: string, code: number, email?: string, notes?: string) {
    const r = (await this.call(`users/${this.uid}/module/registration`, 'POST', {
      module_name: name,
      registration_code: code,
      notification_email: email?.trim() || undefined,
      additional_information: notes?.trim() || undefined,
    })) as { code?: number | string; status?: string; message?: string } | null;
    const c = Number(r?.code ?? (r?.status === 'success' ? 1 : 0));
    if (c === 1) return;
    if (c === -1) throw new EmodulError("That code isn't valid. Generate a new one on the controller.");
    throw new EmodulError(r?.message || 'Registration failed. Try a new code.');
  }

  /** Asks the controller to resend its data. Allowed once every 15 minutes. */
  async forceSync(udid: string) {
    const { status, body } = await this.send(`users/${this.uid}/modules/${udid}/force_data_sync`, 'POST');
    if (status === 406) {
      const wait = (body as { time?: number } | null)?.time ?? 15;
      throw new EmodulError(`You can refresh again in ${wait} min.`, 406);
    }
    if (status < 200 || status >= 300) throw new EmodulError(`eModul server error (${status}).`, status);
  }

  // ----- Zones -----

  /** Permanent constant temperature. */
  setTemperature = (udid: string, z: Zone, celsius: number) => this.setMode(udid, z, 'constantTemp', celsius, 0);

  /** Temporary temperature, back to the schedule after `minutes`. */
  boost = (udid: string, z: Zone, celsius: number, minutes: number) =>
    this.setMode(udid, z, 'timeLimit', celsius, minutes);

  private setMode(udid: string, z: Zone, mode: string, celsius: number, minutes: number) {
    return this.call(`users/${this.uid}/modules/${udid}/zones`, 'POST', {
      mode: {
        id: z.modeId, parentId: z.id, mode,
        constTempTime: minutes, setTemperature: Math.round(celsius * 10), scheduleIndex: 0,
      },
    });
  }

  setZoneOn = (udid: string, z: Zone, on: boolean) =>
    this.call(`users/${this.uid}/modules/${udid}/zones`, 'POST', {
      zone: { id: z.id, zoneState: on ? 'zoneOn' : 'zoneOff' },
    });

  /** Name max 12 characters, icon 0-7. */
  renameZone = (udid: string, z: Zone, name: string, iconId: number) =>
    this.call(`users/${this.uid}/modules/${udid}/zones/${z.id}`, 'PUT', {
      zones_id: z.id, description_id: z.descriptionId, name: name.slice(0, 12), icons_id: iconId,
    });

  // ----- History & alarms -----

  /**
   * "day" and "week" are rolling periods. "month" is a calendar month and needs ?month=1-12&year=,
   * so for "Month" we fetch this month and last month and keep the last 30 days.
   */
  async statistics(udid: string, range: HistoryRange): Promise<StatisticsRaw> {
    const path = `modules/${udid}/statistics/linear/range/${range}`;
    if (range !== 'month') return this.get<StatisticsRaw>(path);
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const month = (d: Date) => this.get<StatisticsRaw>(`${path}?month=${d.getMonth() + 1}&year=${d.getFullYear()}`);
    return lastDays(await Promise.all([month(prev), month(now)]), 30, now);
  }

  async translations(lang: string): Promise<Record<string, string>> {
    const r = await this.get<{ data?: Record<string, string> }>(`i18n/${lang}`);
    return r?.data ?? {};
  }

  alarms(udid: string, from: Date, to: Date) {
    const d = (x: Date) => x.toISOString().slice(0, 10);
    return this.get<Json>(`users/${this.uid}/modules/${udid}/alarm_history/from/${d(from)}/to/${d(to)}/type/all`);
  }

  confirmAlarm = (udid: string, id: number) =>
    this.call(`users/${this.uid}/modules/${udid}/alarm_history`, 'POST', { id });

  // ----- Plumbing -----

  private async get<T>(path: string): Promise<T> {
    return (await this.call(path, 'GET')) as T;
  }

  /** Authorized call; on 401 signs in again once with the saved credentials. */
  private async call(path: string, method: string, body?: object): Promise<Json | null> {
    if (!this.session) throw new EmodulError('Please sign in again.', 401);
    let r = await this.send(path, method, body, this.session.token);
    if (r.status === 401) {
      const s = await this.login(this.session.username, this.session.password);
      r = await this.send(path, method, body, s.token);
    }
    if (r.status < 200 || r.status >= 300) throw new EmodulError(`eModul server error (${r.status}).`, r.status);
    return r.body;
  }

  private async send(path: string, method: string, body?: object, token?: string) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(BASE_URL + path, {
        method,
        signal: ctrl.signal,
        headers: {
          Accept: 'application/json',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      let parsed: Json | null = null;
      try {
        parsed = text ? (JSON.parse(text) as Json) : null;
      } catch {
        parsed = null;
      }
      return { status: res.status, body: parsed };
    } catch (e) {
      throw new EmodulError(ctrl.signal.aborted ? 'eModul is not responding.' : 'No internet connection.');
    } finally {
      clearTimeout(timer);
    }
  }
}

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
