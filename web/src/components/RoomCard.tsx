import { isCooling, isHeating, type Zone } from '@/api/types';
import { fmt } from '@/lib/data';
import { t } from '@/lib/i18n';

export function roomStatus(z: Zone) {
  if (!z.isOn) return t('Off');
  if (z.windowOpen) return t('Window open');
  if (isHeating(z)) return t('Heating to {t}', { t: fmt(z.target) });
  if (isCooling(z)) return t('Cooling to {t}', { t: fmt(z.target) });
  return t('Idle · set {t}', { t: fmt(z.target) });
}

export function RoomCard({ zone, selected, onClick }: { zone: Zone; selected?: boolean; onClick(): void }) {
  const heating = isHeating(zone);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex min-h-[150px] flex-col items-start justify-between gap-3 rounded-[22px] border-2 p-4 text-left transition
        ${selected ? 'border-transparent hover:border-line lg:border-heat' : 'border-transparent hover:border-line'}
        ${heating ? 'bg-[linear-gradient(150deg,#3A2414,#1B1E23_70%)]' : 'bg-card'}
        ${zone.isOn ? '' : 'opacity-50'}`}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="truncate text-[15px] font-semibold">{zone.name}</span>
        <span className={`size-2.5 shrink-0 rounded-full ${heating ? 'bg-heat' : 'bg-[#3A3E46]'}`} aria-hidden />
      </span>
      <span className="text-[42px] leading-none font-semibold tabular-nums tracking-tight">{fmt(zone.current)}</span>
      <span className={`text-[13px] ${heating ? 'text-heat-soft' : 'text-muted'}`}>{roomStatus(zone)}</span>
    </button>
  );
}
