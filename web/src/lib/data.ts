import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { parseAlarms, parseGlobalSchedules, parseHistory, parseSystem, parseTiles, parseZone } from '@/api/parse';
import type { HistoryRange, MenuType, Module, Schedule, Zone } from '@/api/types';
import { useApi } from './session';
import { lang } from './i18n';

const MODULE_KEY = 'thermo.module';

export function useModules() {
  const client = useApi();
  return useQuery({ queryKey: ['modules'], queryFn: () => client.modules() });
}

/** The controller the user is looking at: saved choice, else the account default, else the first. */
export function useSelectedModule(): { module?: Module; select(udid: string): void; modules: Module[]; loading: boolean } {
  const { data: modules = [], isLoading } = useModules();
  const [saved, setSaved] = useState<string | null>(() => {
    try { return localStorage.getItem(MODULE_KEY); } catch { return null; }
  });
  const module = modules.find((m) => m.udid === saved) ?? modules.find((m) => m.default) ?? modules[0];
  const select = (udid: string) => {
    try { localStorage.setItem(MODULE_KEY, udid); } catch { /* ignore */ }
    setSaved(udid);
  };
  return { module, select, modules, loading: isLoading };
}

/** Rooms, device tiles and system units for one controller. Refreshes every 30 s while visible. */
export function useModuleData(udid?: string) {
  const client = useApi();
  return useQuery({
    queryKey: ['module', udid],
    enabled: !!udid,
    refetchInterval: 30_000,
    queryFn: async () => {
      const d = await client.moduleData(udid!);
      return {
        zones: (d.zones?.elements ?? []).flatMap((e) => parseZone(e) ?? []),
        tiles: parseTiles(d),
        units: parseSystem(d.zones?.system),
        globalSchedules: parseGlobalSchedules(d),
        raw: d,
      };
    },
  });
}

/**
 * Target temperature with instant feedback: the UI updates at once and the value is sent
 * to eModul 800 ms after the user stops changing it.
 */
export function useZoneTarget(udid: string | undefined, zone: Zone | undefined) {
  const client = useApi();
  const qc = useQueryClient();
  const [local, setLocal] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [error, setError] = useState<string | null>(null);

  // Drop the local value when switching rooms.
  useEffect(() => { setLocal(null); setError(null); }, [zone?.id]);

  const set = (v: number) => {
    if (!udid || !zone) return;
    setLocal(v);
    setError(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        await client.setTemperature(udid, zone, v);
        // Give the controller a moment, then reload; keep showing the local value meanwhile.
        setTimeout(() => void qc.invalidateQueries({ queryKey: ['module', udid] }), 15_000);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    }, 800);
  };

  return { value: local ?? zone?.target ?? 20, set, error };
}

export function useZoneActions(udid?: string) {
  const client = useApi();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ['module', udid] });
  return {
    boost: useMutation({
      mutationFn: (a: { zone: Zone; celsius: number; minutes: number }) => client.boost(udid!, a.zone, a.celsius, a.minutes),
      onSuccess: refresh,
    }),
    setOn: useMutation({
      mutationFn: (a: { zone: Zone; on: boolean }) => client.setZoneOn(udid!, a.zone, a.on),
      onSuccess: refresh,
    }),
    rename: useMutation({
      mutationFn: (a: { zone: Zone; name: string; icon: number }) => client.renameZone(udid!, a.zone, a.name, a.icon),
      onSuccess: refresh,
    }),
  };
}

/**
 * eModul's labels for menus and sensors in the site language, loaded once per visit.
 * English fills the gaps, since eModul's Romanian and Russian lists are smaller.
 */
export function useTranslations() {
  const client = useApi();
  return useQuery({
    queryKey: ['i18n', lang],
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => {
      const none = {} as Record<string, string>;
      const en = await client.translations('en').catch(() => none);
      if (lang === 'en') return en;
      const own = await client.translations(lang).catch(() => none);
      const merged: Record<string, string> = { ...en };
      for (const [k, v] of Object.entries(own)) if (v && v.trim()) merged[k] = v.trim();
      return merged;
    },
  });
}

/** A history period: a preset, or a custom range of dates (yyyy-mm-dd, inclusive). */
export type HistoryPeriod = HistoryRange | { from: string; to: string };

export function useHistory(udid: string | undefined, period: HistoryPeriod) {
  const client = useApi();
  const { data: tr } = useTranslations();
  return useQuery({
    queryKey: ['history', udid, period],
    enabled: !!udid && !!tr,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const raw = typeof period === 'string'
        ? await client.statistics(udid!, period)
        : await client.statisticsBetween(udid!, new Date(`${period.from}T00:00`), new Date(`${period.to}T23:59`));
      return parseHistory(raw, tr ?? {});
    },
  });
}

export function useAlarms(udid?: string) {
  const client = useApi();
  return useQuery({
    queryKey: ['alarms', udid],
    enabled: !!udid,
    refetchInterval: 120_000,
    queryFn: async () => {
      const to = new Date();
      const from = new Date(to.getTime() - 30 * 86_400_000);
      return parseAlarms(await client.alarms(udid!, from, to)).sort((a, b) => (b.date ?? 0) - (a.date ?? 0));
    },
  });
}

export function useConfirmAlarm(udid?: string) {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => client.confirmAlarm(udid!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alarms', udid] }),
  });
}

export function useControllerActions() {
  const client = useApi();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ['modules'] });
  return {
    makeDefault: useMutation({ mutationFn: (udid: string) => client.setDefault(udid), onSuccess: refresh }),
    register: useMutation({
      mutationFn: (a: { name: string; code: number; email: string; notes: string }) =>
        client.registerModule(a.name, a.code, a.email, a.notes),
      onSuccess: refresh,
    }),
    forceSync: useMutation({ mutationFn: (udid: string) => client.forceSync(udid) }),
  };
}

export function useScheduleActions(udid?: string) {
  const client = useApi();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ['module', udid] });
  return {
    saveLocal: useMutation({
      mutationFn: (a: { zone: Zone; schedule: Schedule }) => client.saveLocalSchedule(udid!, a.zone, a.schedule),
      onSuccess: refresh,
    }),
    saveGlobal: useMutation({
      mutationFn: (a: { zone: Zone; schedule: Schedule; name?: string }) =>
        client.saveGlobalSchedule(udid!, a.zone, a.schedule, a.name),
      onSuccess: refresh,
    }),
  };
}

export function useMenu(udid: string | undefined, type: MenuType) {
  const client = useApi();
  return useQuery({
    queryKey: ['menu', udid, type],
    enabled: !!udid,
    staleTime: 30_000,
    queryFn: () => client.menu(udid!, type),
  });
}

export function useSetMenu(udid: string | undefined, type: MenuType) {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { id: number; body: Record<string, number> }) => client.setMenu(udid!, type, a.id, a.body),
    // The controller applies changes within a few seconds; reload then.
    onSuccess: () => setTimeout(() => void qc.invalidateQueries({ queryKey: ['menu', udid, type] }), 4000),
  });
}

export function useModuleSettings() {
  const client = useApi();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ['modules'] });
  return {
    rename: useMutation({ mutationFn: (a: { udid: string; name: string }) => client.renameModule(a.udid, a.name), onSuccess: refresh }),
    alertEmail: useMutation({ mutationFn: (a: { udid: string; email: string }) => client.setAlertEmail(a.udid, a.email) }),
    remove: useMutation({ mutationFn: (udid: string) => client.removeModule(udid), onSuccess: refresh }),
  };
}

/** "06:30" from minutes after midnight (1440 shows as 24:00). */
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export const fmt = (v?: number | null) => (v == null ? '--' : `${v.toFixed(1)}°`);
