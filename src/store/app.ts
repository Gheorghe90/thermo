import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { EmodulClient, EmodulError, type Session } from '@/api/emodul';
import { parseAlarms, parseHistory, parseSystem, parseTiles, parseZone } from '@/api/parse';
import type { AlarmItem, DeviceTile, HistoryRange, HistorySeries, Module, SystemUnit, Zone } from '@/api/types';
import { ROOM_ICONS } from '@/api/types';

const SESSION_KEY = 'emodul.session';
const MODULE_KEY = 'emodul.module';
const orderKey = (udid: string) => `order.${udid.replace(/[^A-Za-z0-9._-]/g, '')}`;

export const client = new EmodulClient();

type Phase = 'launching' | 'signedOut' | 'signedIn';

interface State {
  phase: Phase;
  modules: Module[];
  selected?: Module;
  zones: Zone[];
  tiles: DeviceTile[];
  units: SystemUnit[];
  history: HistorySeries[];
  alarms: AlarmItem[];
  error?: string;
  busy: boolean;

  bootstrap(): Promise<void>;
  signIn(u: string, p: string): Promise<void>;
  signOut(): Promise<void>;
  loadModules(): Promise<void>;
  select(m: Module): Promise<void>;
  refresh(): Promise<void>;
  setTarget(z: Zone, celsius: number): void;
  setZoneOn(z: Zone, on: boolean): Promise<void>;
  boost(z: Zone, celsius: number, minutes: number): Promise<void>;
  renameZone(z: Zone, name: string, iconId: number): Promise<boolean>;
  moveRoom(id: number, delta: -1 | 1): Promise<void>;
  registerController(name: string, code: number, email: string, notes: string): Promise<string | null>;
  makeDefault(m: Module): Promise<void>;
  forceSync(): Promise<string>;
  loadHistory(r: HistoryRange): Promise<void>;
  loadAlarms(): Promise<void>;
  confirmAlarm(a: AlarmItem): Promise<void>;
}

// Debounced writes and recently-edited zones (keep the user's dial value while the controller catches up).
const pending = new Map<number, ReturnType<typeof setTimeout>>();
const lastEdit = new Map<number, number>();
let translations: Record<string, string> = {};

export const useApp = create<State>((set, get) => {
  const fail = (e: unknown) => {
    const msg = e instanceof Error ? e.message : String(e);
    if (e instanceof EmodulError && e.message.startsWith('Wrong username')) void get().signOut();
    set({ error: msg });
  };

  const applyOrder = async (udid: string, list: Zone[]) => {
    const raw = await SecureStore.getItemAsync(orderKey(udid));
    if (!raw) return list;
    const order: number[] = JSON.parse(raw);
    const pos = (id: number) => (order.indexOf(id) === -1 ? Number.MAX_SAFE_INTEGER : order.indexOf(id));
    return [...list].sort((a, b) => pos(a.id) - pos(b.id));
  };

  return {
    phase: 'launching',
    modules: [],
    zones: [],
    tiles: [],
    units: [],
    history: [],
    alarms: [],
    busy: false,

    async bootstrap() {
      const raw = await SecureStore.getItemAsync(SESSION_KEY);
      if (!raw) return set({ phase: 'signedOut' });
      client.session = JSON.parse(raw) as Session;
      set({ phase: 'signedIn' });
      await get().loadModules();
    },

    async signIn(u, p) {
      set({ busy: true, error: undefined });
      try {
        const s = await client.login(u.trim(), p);
        await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(s));
        set({ phase: 'signedIn' });
        await get().loadModules();
      } catch (e) {
        set({ error: e instanceof Error ? e.message : String(e) });
      } finally {
        set({ busy: false });
      }
    },

    async signOut() {
      client.session = null;
      await SecureStore.deleteItemAsync(SESSION_KEY);
      await SecureStore.deleteItemAsync(MODULE_KEY);
      set({ phase: 'signedOut', modules: [], selected: undefined, zones: [], tiles: [], units: [], history: [], alarms: [] });
    },

    async loadModules() {
      try {
        const modules = await client.modules();
        const saved = await SecureStore.getItemAsync(MODULE_KEY);
        const selected = modules.find((m) => m.udid === saved) ?? modules.find((m) => m.default) ?? modules[0];
        set({ modules, selected });
        await get().refresh();
      } catch (e) {
        fail(e);
      }
    },

    async select(m) {
      await SecureStore.setItemAsync(MODULE_KEY, m.udid);
      set({ selected: m, zones: [], tiles: [], units: [], history: [], alarms: [] });
      await get().refresh();
    },

    async refresh() {
      const m = get().selected;
      if (!m) return;
      try {
        const d = await client.moduleData(m.udid);
        const fresh = await applyOrder(m.udid, (d.zones?.elements ?? []).flatMap((e) => parseZone(e) ?? []));
        const prev = get().zones;
        const zones = fresh.map((z) => {
          const t = lastEdit.get(z.id);
          const local = prev.find((p) => p.id === z.id);
          return t && Date.now() - t < 20000 && local ? { ...z, target: local.target } : z;
        });
        set({ zones, tiles: parseTiles(d), units: parseSystem(d.zones?.system), error: undefined });
      } catch (e) {
        fail(e);
      }
    },

    setTarget(z, celsius) {
      const m = get().selected;
      if (!m) return;
      set({ zones: get().zones.map((x) => (x.id === z.id ? { ...x, target: celsius } : x)) });
      lastEdit.set(z.id, Date.now());
      clearTimeout(pending.get(z.id));
      pending.set(z.id, setTimeout(() => {
        client.setTemperature(m.udid, z, celsius).catch(fail);
      }, 800));
    },

    async setZoneOn(z, on) {
      const m = get().selected;
      if (!m) return;
      set({ zones: get().zones.map((x) => (x.id === z.id ? { ...x, isOn: on } : x)) });
      try {
        await client.setZoneOn(m.udid, z, on);
      } catch (e) {
        fail(e);
      }
    },

    async boost(z, celsius, minutes) {
      const m = get().selected;
      if (!m) return;
      try {
        await client.boost(m.udid, z, celsius, minutes);
        await get().refresh();
      } catch (e) {
        fail(e);
      }
    },

    async renameZone(z, name, iconId) {
      const m = get().selected;
      if (!m) return false;
      try {
        await client.renameZone(m.udid, z, name, iconId);
        set({
          zones: get().zones.map((x) =>
            x.id === z.id ? { ...x, name: name.slice(0, 12), icon: ROOM_ICONS[iconId].key } : x),
        });
        return true;
      } catch (e) {
        fail(e);
        return false;
      }
    },

    /** Room order is kept on this phone, per controller. */
    async moveRoom(id, delta) {
      const m = get().selected;
      const list = [...get().zones];
      const i = list.findIndex((z) => z.id === id);
      const j = i + delta;
      if (!m || i < 0 || j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      set({ zones: list });
      await SecureStore.setItemAsync(orderKey(m.udid), JSON.stringify(list.map((z) => z.id)));
    },

    async registerController(name, code, email, notes) {
      try {
        await client.registerModule(name, code, email, notes);
        await get().loadModules();
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    },

    async makeDefault(m) {
      try {
        await client.setDefault(m.udid);
        set({ modules: await client.modules() });
      } catch (e) {
        fail(e);
      }
    },

    async forceSync() {
      const m = get().selected;
      if (!m) return '';
      try {
        await client.forceSync(m.udid);
        setTimeout(() => void get().refresh(), 20000);
        return 'Requested. New data arrives within a minute.';
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    },

    async loadHistory(range) {
      const m = get().selected;
      if (!m) return;
      try {
        if (!Object.keys(translations).length) {
          translations = await client.translations('en').catch(() => ({}));
        }
        const r = await client.statistics(m.udid, range);
        set({ history: parseHistory(r, translations) });
      } catch (e) {
        fail(e);
      }
    },

    async loadAlarms() {
      const m = get().selected;
      if (!m) return;
      try {
        const to = new Date();
        const from = new Date(to.getTime() - 30 * 86400000);
        const list = parseAlarms(await client.alarms(m.udid, from, to));
        set({ alarms: list.sort((a, b) => (b.date ?? 0) - (a.date ?? 0)) });
      } catch (e) {
        fail(e);
      }
    },

    async confirmAlarm(a) {
      const m = get().selected;
      if (!m) return;
      try {
        await client.confirmAlarm(m.udid, a.id);
        await get().loadAlarms();
      } catch (e) {
        fail(e);
      }
    },
  };
});
