import { t } from '@/lib/i18n';
import type {
  AlarmItem, DeviceTile, HistorySeries, Interval, Json, ModuleDataRaw, Schedule, ScheduleRaw, StatisticsRaw, SystemInfoRaw,
  SystemUnit, Zone, ZoneElementRaw,
} from './types';

const t10 = (v?: number | null) => (v == null ? undefined : v / 10);

export function parseZone(e: ZoneElementRaw): Zone | null {
  const z = e.zone;
  if (!z || z.visibility === false || z.zoneState === 'zoneUnregistered') return null;
  return {
    id: z.id,
    modeId: e.mode?.id ?? 0,
    descriptionId: e.description?.id ?? 0,
    name: e.description?.name || `${t('Zone')} ${z.id}`,
    icon: e.description?.styleIcon,
    current: t10(z.currentTemperature),
    target: t10(z.setTemperature),
    humidity: z.humidity != null && z.humidity >= 0 ? z.humidity : undefined,
    isRelayOn: z.flags?.relayState === 'on',
    algorithm: z.flags?.algorithm ?? 'heating',
    isOn: z.zoneState === 'zoneOn' || z.zoneState === 'noAlarm',
    windowOpen: !!z.flags?.minOneWindowOpen,
    battery: z.batteryLevel != null && z.batteryLevel >= 0 ? z.batteryLevel : undefined,
    mode: e.mode?.mode ?? 'constantTemp',
    modeMinutes: e.mode?.mode === 'timeLimit' ? e.mode.constTempTime : undefined,
    schedule: e.schedule ? parseSchedule(e.schedule) : undefined,
  };
}

/** Unused interval slots come as start/stop 6100; an interval ending at midnight has stop 0. */
function parseIntervals(list: ScheduleRaw['p0Intervals'] = []): Interval[] {
  return list
    .filter((i) => i.start >= 0 && i.start < 1440 && i.stop >= 0 && i.stop <= 1440)
    .map((i) => ({ start: i.start, stop: i.stop === 0 ? 1440 : i.stop, temp: i.temp / 10 }))
    .filter((i) => i.stop > i.start)
    .sort((a, b) => a.start - b.start);
}

export function parseSchedule(r: ScheduleRaw): Schedule {
  return {
    id: r.id,
    index: r.index,
    name: r.name,
    days: Array.from({ length: 7 }, (_, i) => r.p0Days?.[i] === '1'),
    p1: { intervals: parseIntervals(r.p0Intervals), setback: r.p0SetbackTemp / 10 },
    p2: { intervals: parseIntervals(r.p1Intervals), setback: r.p1SetbackTemp / 10 },
  };
}

/** Back to eModul's format (temperatures ×10, day flags as "1"/"0"). */
export function scheduleToRaw(s: Schedule) {
  const iv = (list: Interval[]) => list.map((i) => ({ start: i.start, stop: i.stop, temp: Math.round(i.temp * 10) }));
  return {
    id: s.id,
    index: s.index,
    p0Days: s.days.map((d) => (d ? '1' : '0')),
    p0Intervals: iv(s.p1.intervals),
    p0SetbackTemp: Math.round(s.p1.setback * 10),
    p1Days: s.days.map((d) => (d ? '0' : '1')),
    p1Intervals: iv(s.p2.intervals),
    p1SetbackTemp: Math.round(s.p2.setback * 10),
  };
}

export const parseGlobalSchedules = (d: ModuleDataRaw): Schedule[] =>
  (d.zones?.globalSchedules?.elements ?? []).map(parseSchedule);

/** Checks a schedule against eModul's rules; returns a message or null. */
export function scheduleProblem(s: Schedule): string | null {
  for (const [label, p] of [[t('Program 1'), s.p1], [t('Program 2'), s.p2]] as const) {
    if (p.intervals.length > 3) return `${label}: ${t('at most 3 time periods.')}`;
    if (p.setback < 5 || p.setback > 35) return `${label}: ${t('the other-times temperature must be 5–35°.')}`;
    let last = 0;
    for (const i of p.intervals) {
      if (i.start % 15 || i.stop % 15) return `${label}: ${t('times must be in 15-minute steps.')}`;
      if (i.stop <= i.start) return `${label}: ${t('each period must end after it starts.')}`;
      if (i.start < last) return `${label}: ${t('time periods overlap.')}`;
      if (i.temp < 5 || i.temp > 35) return `${label}: ${t('temperatures must be 5–35°.')}`;
      last = i.stop;
    }
  }
  return null;
}

export function parseTiles(d: ModuleDataRaw): DeviceTile[] {
  return (d.tiles ?? []).flatMap((t) => {
    const p = t.params;
    const title = typeof p?.description === 'string' ? p.description : '';
    if (t.visibility === false || !title) return [];
    return [{
      id: t.id,
      title,
      temperature: typeof p?.currentTemp === 'number' ? p.currentTemp / 10 : undefined,
      working: typeof p?.workingStatus === 'boolean' ? p.workingStatus : undefined,
    }];
  });
}

/** Names arrive HEX-encoded; fall back to the raw string if it isn't hex. */
export function decodeHex(s?: string): string | undefined {
  if (!s) return undefined;
  if (s.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(s)) return s;
  const bytes = new Uint8Array(s.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(s.substr(i * 2, 2), 16);
  try {
    return new TextDecoder().decode(bytes.filter((b) => b !== 0)) || s;
  } catch {
    return s;
  }
}

export function parseSystem(info?: SystemInfoRaw): SystemUnit[] {
  if (!info) return [];
  const data = new Map((info.containersData ?? []).map((d) => [d.parentId, d]));
  return (info.containers ?? [])
    .filter((c) => (c.visibility ?? 1) === 1)
    .map((c) => {
      const d = data.get(c.containerId);
      const type = d?.type ?? 0;
      return {
        id: c.containerId,
        name: decodeHex(c.containerName) ?? `Unit ${c.containerId}`,
        role: type === 0 ? 'M' : `S${type}`,
        version: c.version,
        signal: d?.signal,
      };
    });
}

/** "|&^4fdkl|Kitchen" = user text, "1686:2" = translation + number, "795" = translation. */
export function seriesLabel(key: string, tr: Record<string, string>): string {
  const mark = '|&^4fdkl|';
  if (key.startsWith(mark)) return key.slice(mark.length);
  const [base, n] = key.split(':');
  if (n !== undefined && tr[base]) return `${tr[base]} ${n}`;
  return tr[key] ?? key;
}

const parseStamp = (x: string) => {
  // yyyyMMddHHmm
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(x);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN;
};

export function parseHistory(r: StatisticsRaw, tr: Record<string, string>): HistorySeries[] {
  return Object.entries(r.data?.history ?? {})
    .map(([key, pts]) => ({
      id: key,
      name: seriesLabel(key, tr),
      samples: pts
        .map((p) => ({ t: parseStamp(p.x), v: p.y as number }))
        .filter((s) => !Number.isNaN(s.t) && typeof s.v === 'number'),
    }))
    .filter((s) => s.samples.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The alarm list format isn't documented, so fields are read loosely. */
export function parseAlarms(v: Json): AlarmItem[] {
  if (Array.isArray(v)) return v.flatMap((x) => (x && typeof x === 'object' && !Array.isArray(x) ? toAlarm(x) : []));
  if (v && typeof v === 'object') {
    for (const k of ['elements', 'data', 'alarms', 'history']) {
      if (k in v) return parseAlarms((v as Record<string, Json>)[k]);
    }
  }
  return [];
}

function toAlarm(o: { [k: string]: Json }): AlarmItem[] {
  if (typeof o.id !== 'number') return [];
  const str = (...keys: string[]) => {
    for (const k of keys) if (typeof o[k] === 'string' && o[k]) return o[k] as string;
    return undefined;
  };
  const raw = str('date', 'time', 'created_at', 'createdAt', 'startTime');
  const date = raw ? Date.parse(raw.replace(' ', 'T')) : NaN;
  return [{
    id: o.id,
    title: str('description', 'message', 'text', 'name', 'alarm') ?? `Alarm ${o.id}`,
    kind: str('type', 'alarmType', 'category') ?? 'notification',
    date: Number.isNaN(date) ? undefined : date,
    confirmed: o.confirmed === true || o.isConfirmed === true,
  }];
}
