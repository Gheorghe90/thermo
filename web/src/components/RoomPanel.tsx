import { useEffect, useRef, useState } from 'react';
import { isCooling, isHeating, iconIndex, ROOM_ICONS, type Zone } from '@/api/types';
import { fmt, hhmm, useScheduleActions, useZoneActions, useZoneTarget } from '@/lib/data';
import { Dial } from './Dial';
import { isScheduleMode, ScheduleCard, scheduleNow } from './ScheduleCard';
import { Icon } from './Icon';
import { ErrorNote } from './Shell';
import { Forecast, Outside, RoomNow } from './Climate';
import { t } from '@/lib/i18n';

/** Everything for one room. `wide` puts the controls and the schedule side by side (one-room homes, desktop). */
export function RoomPanel({ udid, zone, wide = false }: { udid: string; zone: Zone; wide?: boolean }) {
  const { value, set, error } = useZoneTarget(udid, zone);
  const { boost, setOn, rename } = useZoneActions(udid);
  const { saveLocal } = useScheduleActions(udid);
  const [editing, setEditing] = useState(false);

  const status = t(!zone.isOn ? 'Off' : isHeating(zone) ? 'Heating' : isCooling(zone) ? 'Cooling' : 'Idle');
  const step = (d: number) => set(Math.min(35, Math.max(5, value + d)));
  const following = isScheduleMode(zone.mode);
  const now = zone.schedule ? scheduleNow(zone.schedule) : null;

  const header = (
    <div className="flex items-center justify-between gap-3">
      <h2 className="truncate text-xl font-bold">{zone.name}</h2>
      <button type="button" onClick={() => setEditing(true)} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-heat hover:bg-card">
        <Icon name="pencil" size={16} /> {t('Edit room')}
      </button>
    </div>
  );

  const modeSwitch = zone.schedule ? (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label={t('How this room is heated')} className="grid grid-cols-2 gap-1 rounded-2xl bg-card p-1">
        <button type="button" role="radio" aria-checked={following} disabled={saveLocal.isPending || !zone.isOn}
          onClick={() => { if (!following) saveLocal.mutate({ zone, schedule: zone.schedule! }); }}
          className={`h-10 rounded-xl text-sm font-semibold transition disabled:opacity-50 ${following ? 'bg-heat text-on-heat' : 'text-soft hover:text-ink'}`}>
          {saveLocal.isPending ? t('Switching…') : t('Follow schedule')}
        </button>
        <button type="button" role="radio" aria-checked={!following} disabled={!zone.isOn}
          onClick={() => { if (following) set(value); }}
          className={`h-10 rounded-xl text-sm font-semibold transition disabled:opacity-50 ${!following ? 'bg-heat text-on-heat' : 'text-soft hover:text-ink'}`}>
          {t('Fixed temperature')}
        </button>
      </div>
      <p className="text-center text-sm text-soft">
        {!zone.isOn ? t('This room is turned off.')
          : following ? (now ? <>{t('Following the schedule:')} <b className="font-semibold text-ink">{fmt(now.temp)}</b> {t('until {time}', { time: hhmm(now.until) })}.</> : t('Following the schedule.'))
          : zone.mode === 'timeLimit' ? <>{t('Temporary')} <b className="font-semibold text-ink">{fmt(zone.target)}</b>{zone.modeMinutes ? ` ${t('for {n} min', { n: zone.modeMinutes })}` : ''}, {t('then back to the schedule.')}</>
          : <>{t('Holding')} <b className="font-semibold text-ink">{fmt(zone.target)}</b> {t('day and night. The schedule is not used.')}</>}
      </p>
    </div>
  ) : null;

  const controls = (
    <>
      <Dial value={value} onChange={set} disabled={!zone.isOn} status={status} subtitle={t('Target temperature')} />
      <div className="flex justify-center gap-5">
        <button type="button" aria-label={t('Lower temperature')} disabled={!zone.isOn} onClick={() => step(-0.5)}
          className="flex size-14 items-center justify-center rounded-full bg-card2 text-cool transition hover:brightness-125 disabled:opacity-40">
          <Icon name="minus" size={26} />
        </button>
        <button type="button" aria-label={t('Raise temperature')} disabled={!zone.isOn} onClick={() => step(0.5)}
          className="flex size-14 items-center justify-center rounded-full bg-card2 text-heat transition hover:brightness-125 disabled:opacity-40">
          <Icon name="plus" size={26} />
        </button>
      </div>
      <p className="-mt-2 text-center text-xs text-muted">
        {following ? t('Changing the temperature switches to a fixed temperature.') : t('Drag the dial or use − / +.')}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={!zone.isOn || boost.isPending}
          onClick={() => boost.mutate({ zone, celsius: value, minutes: 120 })}
          className="h-11 rounded-xl bg-card2 text-sm font-medium transition hover:bg-line disabled:opacity-40">
          {boost.isPending ? t('Boosting…') : t('Boost {t} for 2 h', { t: fmt(value) })}
        </button>
        <button type="button" disabled={setOn.isPending} onClick={() => setOn.mutate({ zone, on: !zone.isOn })}
          className={`flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition disabled:opacity-40
            ${zone.isOn ? 'bg-card2 hover:bg-line' : 'bg-heat text-on-heat'}`}>
          <Icon name="power" size={16} /> {zone.isOn ? t('Turn off') : t('Turn on')}
        </button>
      </div>
      <ErrorNote error={error ?? boost.error ?? setOn.error ?? saveLocal.error} />
    </>
  );

  // Measured room temperature next to the outside temperature: the first thing people look for.
  const climate = (
    <div className="@container">
      {/* Narrow: room + outside side by side, forecast below. Wide: all three in one row. */}
      <div className="grid grid-cols-2 gap-2.5 @[56rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.7fr)]">
        <RoomNow zone={zone} />
        <Outside />
        <Forecast />
      </div>
    </div>
  );

  const details = (
    <dl className="divide-y divide-line rounded-2xl bg-card px-4 text-sm">
      {zone.humidity != null ? <Row label={t('Humidity')} value={`${zone.humidity}%`} /> : null}
      {zone.battery != null ? <Row label={t('Sensor battery')} value={`${zone.battery}%`} /> : null}
      <Row label={t('Window')} value={zone.windowOpen ? t('Open') : t('Closed')} />
    </dl>
  );

  const dialog = editing ? (
    <EditRoomDialog zone={zone} busy={rename.isPending} error={rename.error}
      onClose={() => setEditing(false)}
      onSave={(name, icon) => rename.mutate({ zone, name, icon }, { onSuccess: () => setEditing(false) })} />
  ) : null;

  if (wide) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        {climate}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,380px)_1fr]">
          <div className="flex flex-col gap-5">{modeSwitch}{controls}</div>
          <div className="flex flex-col gap-4"><ScheduleCard udid={udid} zone={zone} />{details}</div>
        </div>
        {dialog}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      {header}{climate}{modeSwitch}{controls}<ScheduleCard udid={udid} zone={zone} />{details}{dialog}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-3">
      <dt className="text-soft">{label}</dt>
      <dd className="text-muted">{value}</dd>
    </div>
  );
}

function EditRoomDialog({ zone, busy, error, onClose, onSave }: {
  zone: Zone; busy: boolean; error: unknown; onClose(): void; onSave(name: string, icon: number): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(zone.name);
  const [icon, setIcon] = useState(iconIndex(zone.icon));
  useEffect(() => { ref.current?.showModal(); }, []);

  return (
    <dialog ref={ref} onClose={onClose}
      className="m-auto w-[min(92vw,440px)] rounded-3xl border border-line bg-panel p-6 text-ink backdrop:bg-black/60">
      <form method="dialog" className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(name.trim(), icon); }}>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{t('Edit room')}</h2>
          <button type="button" aria-label={t('Close')} onClick={() => ref.current?.close()} className="rounded-full p-2 hover:bg-card"><Icon name="close" /></button>
        </div>
        <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
          <span className="flex justify-between">{t('Name')} <span className="font-medium">{name.length} / 12</span></span>
          <input value={name} maxLength={12} onChange={(e) => setName(e.target.value)} autoFocus
            className="h-12 rounded-xl border border-line bg-card px-3.5 text-base font-normal text-ink outline-none focus:border-heat" />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold text-muted">{t('Icon')}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ROOM_ICONS.map((ic) => (
              <label key={ic.key} className={`cursor-pointer rounded-xl border-2 px-2 py-2.5 text-center text-xs
                ${icon === ic.id ? 'border-heat bg-heat-sel text-heat' : 'border-transparent bg-card text-soft'}`}>
                <input type="radio" name="icon" className="sr-only" checked={icon === ic.id} onChange={() => setIcon(ic.id)} />
                {t(ic.label)}
              </label>
            ))}
          </div>
        </fieldset>
        <ErrorNote error={error} />
        <button type="submit" disabled={busy || !name.trim()} className="h-12 rounded-xl bg-heat font-semibold text-on-heat disabled:opacity-50">
          {busy ? t('Saving…') : t('Save')}
        </button>
      </form>
    </dialog>
  );
}
