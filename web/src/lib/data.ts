import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { parseAlarms, parseHistory, parseSystem, parseTiles, parseZone } from '@/api/parse';
import type { HistoryRange, Module, Zone } from '@/api/types';
import { useApi } from './session';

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

let translations: Record<string, string> | null = null;

export function useHistory(udid: string | undefined, range: HistoryRange) {
  const client = useApi();
  return useQuery({
    queryKey: ['history', udid, range],
    enabled: !!udid,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      translations ??= await client.translations('en').catch(() => ({}));
      return parseHistory(await client.statistics(udid!, range), translations);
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

export const fmt = (v?: number | null) => (v == null ? '--' : `${v.toFixed(1)}°`);
