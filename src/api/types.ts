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
  };
  description?: { id?: number; name?: string; styleIcon?: string };
  mode?: { id: number; mode?: string; constTempTime?: number; setTemperature?: number };
}

export interface SystemInfoRaw {
  containers?: { containerId: number; version?: string; containerName?: string; visibility?: number }[];
  containersData?: { parentId: number; type?: number; signal?: number }[];
}

export interface ModuleDataRaw {
  zones?: { elements?: ZoneElementRaw[]; system?: SystemInfoRaw };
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
  { id: 0, key: 'living_room', label: 'Living', icon: 'sofa' },
  { id: 1, key: 'bathroom', label: 'Bathroom', icon: 'bathtub' },
  { id: 2, key: 'kitchen', label: 'Kitchen', icon: 'silverware-fork-knife' },
  { id: 3, key: 'children', label: 'Kids', icon: 'teddy-bear' },
  { id: 4, key: 'bedroom', label: 'Bedroom', icon: 'bed' },
  { id: 5, key: 'wardrobe', label: 'Wardrobe', icon: 'wardrobe' },
  { id: 6, key: 'corridor', label: 'Corridor', icon: 'door' },
  { id: 7, key: 'garage', label: 'Garage', icon: 'garage' },
] as const;

export type RoomIconName = (typeof ROOM_ICONS)[number]['icon'];

export const roomIcon = (key?: string): RoomIconName | 'home-thermometer' =>
  ROOM_ICONS.find((r) => r.key === key)?.icon ?? 'home-thermometer';

export const iconIndex = (key?: string) => ROOM_ICONS.find((r) => r.key === key)?.id ?? 0;
