import { useEffect, useRef, useState } from 'react';
import { isCooling, isHeating, iconIndex, ROOM_ICONS, type Zone } from '@/api/types';
import { fmt, useZoneActions, useZoneTarget } from '@/lib/data';
import { Dial } from './Dial';
import { ScheduleCard } from './ScheduleCard';
import { Icon } from './Icon';
import { ErrorNote } from './Shell';

/** Everything for one room: dial, +/-, heating modes, on/off and rename. */
export function RoomPanel({ udid, zone }: { udid: string; zone: Zone }) {
  const { value, set, error } = useZoneTarget(udid, zone);
  const { boost, setOn, rename } = useZoneActions(udid);
  const [editing, setEditing] = useState(false);

  const status = isHeating(zone) ? 'Heating' : isCooling(zone) ? 'Cooling' : 'Holding';
  const subtitle = [zone.current != null ? `Now ${fmt(zone.current)}` : null, zone.humidity != null ? `${zone.humidity}%` : null]
    .filter(Boolean).join(' · ');
  const step = (d: number) => set(Math.min(35, Math.max(5, value + d)));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="truncate text-xl font-bold">{zone.name}</h2>
        <button type="button" onClick={() => setEditing(true)} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-heat hover:bg-card">
          <Icon name="pencil" size={16} /> Edit room
        </button>
      </div>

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

      <dl className="divide-y divide-line rounded-2xl bg-card px-4 text-sm">
        {zone.humidity != null ? <Row label="Humidity" value={`${zone.humidity}%`} /> : null}
        {zone.battery != null ? <Row label="Sensor battery" value={`${zone.battery}%`} /> : null}
        <Row label="Mode" value={modeLabel(zone)} />
        <Row label="Window" value={zone.windowOpen ? 'Open' : 'Closed'} />
      </dl>

      <ScheduleCard udid={udid} zone={zone} />

      <ErrorNote error={error ?? boost.error ?? setOn.error} />

      {editing ? (
        <EditRoomDialog zone={zone} busy={rename.isPending} error={rename.error}
          onClose={() => setEditing(false)}
          onSave={(name, icon) => rename.mutate({ zone, name, icon }, { onSuccess: () => setEditing(false) })} />
      ) : null}
    </div>
  );
}

function modeLabel(z: Zone) {
  if (/schedule/i.test(z.mode)) return 'Following schedule';
  if (z.mode === 'timeLimit') return z.modeMinutes ? `Temporary · ${z.modeMinutes} min` : 'Temporary';
  return 'Fixed temperature';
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
