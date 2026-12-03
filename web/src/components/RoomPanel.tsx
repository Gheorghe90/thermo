import { useEffect, useRef, useState } from 'react';
import { isCooling, isHeating, iconIndex, ROOM_ICONS, type Zone } from '@/api/types';
import { fmt, hhmm, useScheduleActions, useZoneActions, useZoneTarget } from '@/lib/data';
import { Dial } from './Dial';
import { isScheduleMode, ScheduleCard, scheduleNow } from './ScheduleCard';
import { Icon } from './Icon';
import { ErrorNote } from './Shell';

/** Everything for one room. `wide` puts the controls and the schedule side by side (one-room homes, desktop). */
export function RoomPanel({ udid, zone, wide = false }: { udid: string; zone: Zone; wide?: boolean }) {
  const { value, set, error } = useZoneTarget(udid, zone);
  const { boost, setOn, rename } = useZoneActions(udid);
  const { saveLocal } = useScheduleActions(udid);
  const [editing, setEditing] = useState(false);

  const status = !zone.isOn ? 'Off' : isHeating(zone) ? 'Heating' : isCooling(zone) ? 'Cooling' : 'Idle';
  const subtitle = [zone.current != null ? `Room ${fmt(zone.current)}` : null, zone.humidity != null ? `${zone.humidity}% humidity` : null]
    .filter(Boolean).join(' · ');
  const step = (d: number) => set(Math.min(35, Math.max(5, value + d)));
  const following = isScheduleMode(zone.mode);
  const now = zone.schedule ? scheduleNow(zone.schedule) : null;

  const header = (
    <div className="flex items-center justify-between gap-3">
      <h2 className="truncate text-xl font-bold">{zone.name}</h2>
      <button type="button" onClick={() => setEditing(true)} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-heat hover:bg-card">
        <Icon name="pencil" size={16} /> Edit room
      </button>
    </div>
  );

  const modeSwitch = zone.schedule ? (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="How this room is heated" className="grid grid-cols-2 gap-1 rounded-2xl bg-card p-1">
        <button type="button" role="radio" aria-checked={following} disabled={saveLocal.isPending || !zone.isOn}
          onClick={() => { if (!following) saveLocal.mutate({ zone, schedule: zone.schedule! }); }}
          className={`h-10 rounded-xl text-sm font-semibold transition disabled:opacity-50 ${following ? 'bg-heat text-on-heat' : 'text-soft hover:text-ink'}`}>
          {saveLocal.isPending ? 'Switching…' : 'Follow schedule'}
        </button>
        <button type="button" role="radio" aria-checked={!following} disabled={!zone.isOn}
          onClick={() => { if (following) set(value); }}
          className={`h-10 rounded-xl text-sm font-semibold transition disabled:opacity-50 ${!following ? 'bg-heat text-on-heat' : 'text-soft hover:text-ink'}`}>
          Fixed temperature
        </button>
      </div>
      <p className="text-center text-sm text-soft">
        {!zone.isOn ? 'This room is turned off.'
          : following ? <>Following the schedule{now ? <>: <b className="font-semibold text-ink">{fmt(now.temp)}</b> until {hhmm(now.until)}</> : null}.</>
          : zone.mode === 'timeLimit' ? <>Temporary <b className="font-semibold text-ink">{fmt(zone.target)}</b>{zone.modeMinutes ? ` for ${zone.modeMinutes} min` : ''}, then back to the schedule.</>
          : <>Holding <b className="font-semibold text-ink">{fmt(zone.target)}</b> day and night. The schedule is not used.</>}
      </p>
    </div>
  ) : null;

  const controls = (
    <>
      <Dial value={value} onChange={set} disabled={!zone.isOn} status={status} subtitle={subtitle} />
      <div className="flex justify-center gap-5">
        <button type="button" aria-label="Lower temperature" disabled={!zone.isOn} onClick={() => step(-0.5)}
          className="flex size-14 items-center justify-center rounded-full bg-card2 text-cool transition hover:brightness-125 disabled:opacity-40">
          <Icon name="minus" size={26} />
        </button>
        <button type="button" aria-label="Raise temperature" disabled={!zone.isOn} onClick={() => step(0.5)}
          className="flex size-14 items-center justify-center rounded-full bg-card2 text-heat transition hover:brightness-125 disabled:opacity-40">
          <Icon name="plus" size={26} />
        </button>
      </div>
      <p className="-mt-2 text-center text-xs text-muted">
        {following ? 'Changing the temperature switches to a fixed temperature.' : 'Drag the dial or use − / +.'}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={!zone.isOn || boost.isPending}
          onClick={() => boost.mutate({ zone, celsius: value, minutes: 120 })}
          className="h-11 rounded-xl bg-card2 text-sm font-medium transition hover:bg-line disabled:opacity-40">
          {boost.isPending ? 'Boosting…' : `Boost ${fmt(value)} for 2 h`}
        </button>
        <button type="button" disabled={setOn.isPending} onClick={() => setOn.mutate({ zone, on: !zone.isOn })}
          className={`flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition disabled:opacity-40
            ${zone.isOn ? 'bg-card2 hover:bg-line' : 'bg-heat text-on-heat'}`}>
          <Icon name="power" size={16} /> {zone.isOn ? 'Turn off' : 'Turn on'}
        </button>
      </div>
      <ErrorNote error={error ?? boost.error ?? setOn.error ?? saveLocal.error} />
    </>
  );

  const details = (
    <dl className="divide-y divide-line rounded-2xl bg-card px-4 text-sm">
      {zone.humidity != null ? <Row label="Humidity" value={`${zone.humidity}%`} /> : null}
      {zone.battery != null ? <Row label="Sensor battery" value={`${zone.battery}%`} /> : null}
      <Row label="Window" value={zone.windowOpen ? 'Open' : 'Closed'} />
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
      {header}{modeSwitch}{controls}<ScheduleCard udid={udid} zone={zone} />{details}{dialog}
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
          <h2 className="text-xl font-bold">Edit room</h2>
          <button type="button" aria-label="Close" onClick={() => ref.current?.close()} className="rounded-full p-2 hover:bg-card"><Icon name="close" /></button>
        </div>
        <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
          <span className="flex justify-between">Name <span className="font-medium">{name.length} / 12</span></span>
          <input value={name} maxLength={12} onChange={(e) => setName(e.target.value)} autoFocus
            className="h-12 rounded-xl border border-line bg-card px-3.5 text-base font-normal text-ink outline-none focus:border-heat" />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold text-muted">Icon</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ROOM_ICONS.map((ic) => (
              <label key={ic.key} className={`cursor-pointer rounded-xl border-2 px-2 py-2.5 text-center text-xs
                ${icon === ic.id ? 'border-heat bg-heat-sel text-heat' : 'border-transparent bg-card text-soft'}`}>
                <input type="radio" name="icon" className="sr-only" checked={icon === ic.id} onChange={() => setIcon(ic.id)} />
                {ic.label}
              </label>
            ))}
          </div>
        </fieldset>
        <ErrorNote error={error} />
        <button type="submit" disabled={busy || !name.trim()} className="h-12 rounded-xl bg-heat font-semibold text-on-heat disabled:opacity-50">
          {busy ? 'Saving…' : 'Save'}
        </button>
      </form>
    </dialog>
  );
}
