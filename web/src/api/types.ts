// Raw eModul payloads. Temperatures arrive as integers × 10 (219 = 21.9 °C).

export type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

export interface LoginResponse {
  authenticated: boolean;
  user_id?: number;
  token?: string;
}

export interface Module {
  udid: string;
  name: string;
  type?: string;
  default?: boolean;
  controllerStatus?: string;
  moduleStatus?: string;
  version?: string; // e.g. "TECH: i-3 (v.1.4.15)"
  email?: string;
  country?: string;
  zipCode?: string;
  gmtTime?: string;
  company?: string;
}

export interface ZoneElementRaw {
  zone?: {
    id: number;
    currentTemperature?: number | null;
    setTemperature?: number | null;
    humidity?: number | null;
    flags?: { relayState?: string; algorithm?: string; minOneWindowOpen?: boolean };
    zoneState?: string;
    visibility?: boolean;
    duringChange?: boolean;
    batteryLevel?: number | null;
    signalStrength?: number | null;
    time?: string;
    actuatorsOpen?: number | null;
  };
  actuators?: { id: number; index?: number; state?: string; signalStrength?: number | null; batteryLevel?: number | null; errorCode?: number }[];
  windowsSensors?: { id: number; index?: number; state?: string; signalStrength?: number | null; batteryLevel?: number | null }[];
  additionalContacts?: { id: number; index?: number; state?: string; signalStrength?: number | null; batteryLevel?: number | null }[];
  description?: { id?: number; name?: string; styleIcon?: string };
  mode?: { id: number; mode?: string; constTempTime?: number; setTemperature?: number; scheduleIndex?: number };
  schedule?: ScheduleRaw;
}

/** Weekly schedule as eModul sends it. Times are minutes from midnight, temperatures ×10. */
export interface ScheduleRaw {
  id: number;
  index: number; // -1..-40 = a room's own schedule, 0..4 = shared ("global") schedule
  name?: string;
  p0Days: string[];
  p0Intervals: { start: number; stop: number; temp: number }[];
  p0SetbackTemp: number;
  p1Days: string[];
  p1Intervals: { start: number; stop: number; temp: number }[];
  p1SetbackTemp: number;
}

export interface SystemInfoRaw {
  containers?: { containerId: number; version?: string; containerName?: string; visibility?: number }[];
  containersData?: { parentId: number; type?: number; signal?: number }[];
}

export interface ModuleDataRaw {
  zones?: { elements?: ZoneElementRaw[]; system?: SystemInfoRaw; globalSchedules?: { elements?: ScheduleRaw[] } };
  tiles?: { id: number; type?: number; visibility?: boolean; params?: Record<string, Json> }[];
}

export interface StatisticsRaw {
  data?: { history?: Record<string, { x: string; y: number | null }[]>; descriptions?: string[] };
}

// ---------- App models ----------

export interface Zone {
  id: number;
  modeId: number;
  descriptionId: number;
  name: string;
  icon?: string;
  current?: number;
  target?: number;
  humidity?: number;
  isRelayOn: boolean;
  algorithm: string; // heating | cooling
  isOn: boolean;
  windowOpen: boolean;
  battery?: number;
  /** eModul mode name: constantTemp, timeLimit, or a schedule mode. */
  mode: string;
  /** Minutes left for a temporary (timeLimit) temperature. */
  modeMinutes?: number;
  schedule?: Schedule;
}

export interface Interval {
  start: number; // minutes from midnight, multiple of 15
  stop: number; // minutes, up to 1440
  temp: number; // °C
}

export interface Program {
  intervals: Interval[]; // up to 3
  setback: number; // °C outside the intervals
}

/** A weekly schedule with two programs; each weekday uses program 1 or program 2. */
export interface Schedule {
  id: number;
  index: number;
  name?: string;
  /** Monday first. true = this day uses program 1, false = program 2. */
  days: boolean[];
  p1: Program;
  p2: Program;
}

export const isShared = (s: Schedule) => s.index >= 0;

// ---------- Controller menus ----------

export type MenuType = 'MU' | 'MI' | 'MS' | 'MP';

export interface MenuItem {
  menuType: MenuType;
  type: number;
  id: number;
  parentId: number;
  access: boolean;
  txtId: number;
  iconId?: number;
  params: Record<string, Json>;
  duringChange?: string | null;
}

export const isHeating = (z: Zone) => z.isRelayOn && z.algorithm === 'heating';
export const isCooling = (z: Zone) => z.isRelayOn && z.algorithm === 'cooling';

export interface DeviceTile {
  id: number;
  title: string;
  temperature?: number;
  working?: boolean;
}

export interface SystemUnit {
  id: number;
  name: string;
  role: string; // M, S1..S5
  version?: string;
  signal?: number;
}

export interface HistorySeries {
  id: string;
  name: string;
  samples: { t: number; v: number }[]; // epoch ms
}

export interface AlarmItem {
  id: number;
  title: string;
  kind: string;
  date?: number;
  confirmed: boolean;
}

export type HistoryRange = 'day' | 'week' | 'month';

export const ROOM_ICONS = [
  { id: 0, key: 'living_room', label: 'Living room' },
  { id: 1, key: 'bathroom', label: 'Bathroom' },
  { id: 2, key: 'kitchen', label: 'Kitchen' },
  { id: 3, key: 'children', label: 'Kids room' },
  { id: 4, key: 'bedroom', label: 'Bedroom' },
  { id: 5, key: 'wardrobe', label: 'Wardrobe' },
  { id: 6, key: 'corridor', label: 'Corridor' },
  { id: 7, key: 'garage', label: 'Garage' },
] as const;

export const iconIndex = (key?: string) => ROOM_ICONS.find((r) => r.key === key)?.id ?? 0;
