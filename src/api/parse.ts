import type {
  AlarmItem, DeviceTile, Json, ModuleDataRaw, StatisticsRaw, SystemInfoRaw, SystemUnit, Zone, ZoneElementRaw, HistorySeries,
} from './types';

const t10 = (v?: number | null) => (v == null ? undefined : v / 10);

export function parseZone(e: ZoneElementRaw): Zone | null {
  const z = e.zone;
  if (!z || z.visibility === false || z.zoneState === 'zoneUnregistered') return null;
  return {
    id: z.id,
    modeId: e.mode?.id ?? 0,
    descriptionId: e.description?.id ?? 0,
    name: e.description?.name || `Zone ${z.id}`,
    icon: e.description?.styleIcon,
    current: t10(z.currentTemperature),
    target: t10(z.setTemperature),
    humidity: z.humidity != null && z.humidity >= 0 ? z.humidity : undefined,
    isRelayOn: z.flags?.relayState === 'on',
    algorithm: z.flags?.algorithm ?? 'heating',
    isOn: z.zoneState === 'zoneOn' || z.zoneState === 'noAlarm',
    windowOpen: !!z.flags?.minOneWindowOpen,
    battery: z.batteryLevel != null && z.batteryLevel >= 0 ? z.batteryLevel : undefined,
  };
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
