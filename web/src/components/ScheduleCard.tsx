import { useEffect, useRef, useState } from 'react';
import { isShared, type Interval, type Program, type Schedule, type Zone } from '@/api/types';
import { scheduleProblem } from '@/api/parse';
import { fmt, hhmm, useModuleData, useScheduleActions } from '@/lib/data';
import { Icon } from './Icon';
import { ErrorNote } from './Shell';
import { t, WEEKDAYS, WEEKDAYS_SHORT } from '@/lib/i18n';

const DAYS = WEEKDAYS_SHORT;
const DAY_NAMES = WEEKDAYS;
const sharedName = (s: Schedule) => (s.name && s.name !== 'default' ? s.name : t('Shared schedule {n}', { n: s.index + 1 }));
export const isScheduleMode = (mode: string) => /schedule/i.test(mode);

/** What the schedule asks for right now: which program applies today, the temperature, and until when. */
export function scheduleNow(s: Schedule, at = new Date()) {
  const day = (at.getDay() + 6) % 7; // Monday = 0
  const program1 = s.days[day];
  const p = program1 ? s.p1 : s.p2;
  const m = at.getHours() * 60 + at.getMinutes();
  const cur = p.intervals.find((i) => m >= i.start && m < i.stop);
  const next = p.intervals.find((i) => i.start > m);
  return { day, program1, program: p, minute: m, temp: cur ? cur.temp : p.setback, until: cur ? cur.stop : next ? next.start : 1440 };
}

/** Which days a program covers, e.g. "Mo–Fr" or "Sa, Su". */
function dayList(days: boolean[], program1: boolean) {
  const idx = days.flatMap((d, i) => (d === program1 ? [i] : []));
  if (!idx.length) return t('No days');
  const contiguous = idx.every((d, i) => i === 0 || d === idx[i - 1] + 1);
  return contiguous && idx.length > 2 ? `${DAYS[idx[0]]}–${DAYS[idx[idx.length - 1]]}` : idx.map((i) => DAYS[i]).join(', ');
}

/** A 24-hour strip: warm blocks for the time periods, dark for "other times". */
function DayBar({ program, now }: { program: Program; now?: number }) {
  return (
    <div className="relative h-3 rounded-full bg-[#23262C]" aria-hidden>
      {now != null ? <span className="absolute -inset-y-1 z-10 w-0.5 rounded bg-ink" style={{ left: `${(now / 1440) * 100}%` }} /> : null}
      {program.intervals.map((i) => (
        <span key={i.start} className="absolute inset-y-0 rounded-full bg-heat/80"
          style={{ left: `${(i.start / 1440) * 100}%`, width: `${((i.stop - i.start) / 1440) * 100}%` }} />
      ))}
    </div>
  );
}

function ProgramSummary({ label, days, program, now }: { label: string; days: string; program: Program; now?: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-semibold">{label}{now != null ? <span className="ml-2 rounded-md bg-heat-sel px-1.5 py-0.5 text-[11px] font-semibold text-heat">{t('Today')}</span> : null}</span>
        <span className="text-muted">{days}</span>
      </div>
      <DayBar program={program} now={now} />
      <div className="flex justify-between text-[11px] text-muted"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      <ul className="flex flex-col gap-1 text-sm text-soft">
        {program.intervals.map((i) => (
          <li key={i.start} className="flex justify-between"><span>{hhmm(i.start)}–{hhmm(i.stop)}</span><span>{fmt(i.temp)}</span></li>
        ))}
        <li className="flex justify-between text-muted"><span>{t('Other times')}</span><span>{fmt(program.setback)}</span></li>
      </ul>
    </div>
  );
}

/** The room's weekly schedule, with buttons to edit it or go back to following it. */
export function ScheduleCard({ udid, zone }: { udid: string; zone: Zone }) {
  const { data } = useModuleData(udid);
  const [editing, setEditing] = useState(false);
  const schedule = zone.schedule;
  if (!schedule) return null;
  const following = isScheduleMode(zone.mode);
  const now = scheduleNow(schedule);

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <h3 className="font-semibold">{t('Weekly schedule')}</h3>
          <span className={`text-xs ${following ? 'text-ok' : 'text-muted'}`}>{following ? t('In use') : t('Not in use: the room holds a fixed temperature')}</span>
        </div>
        <button type="button" onClick={() => setEditing(true)}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-heat hover:bg-card2">
          <Icon name="pencil" size={16} /> {t('Edit')}
        </button>
      </div>
      <div className="flex gap-1" aria-label={t('Days and their program')}>
        {schedule.days.map((p1, i) => (
          <span key={i} title={`${DAY_NAMES[i]}: ${t(p1 ? 'Program 1' : 'Program 2')}`}
            className={`flex h-8 flex-1 items-center justify-center rounded-lg text-xs font-semibold
              ${p1 ? 'bg-heat-sel text-heat' : 'bg-[#1d2a36] text-cool'}`}>{DAYS[i]}</span>
        ))}
      </div>
      <ProgramSummary label={t('Program 1')} days={dayList(schedule.days, true)} program={schedule.p1} now={now.program1 ? now.minute : undefined} />
      <ProgramSummary label={t('Program 2')} days={dayList(schedule.days, false)} program={schedule.p2} now={now.program1 ? undefined : now.minute} />
      <p className="border-t border-line pt-3 text-xs text-muted">
        {t('Warm blocks are the time periods; "other times" covers the rest of the day.')}
        {following ? '' : ` ${t('If you switch to the schedule, right now it would ask for {t} until {time}.', { t: fmt(now.temp), time: hhmm(now.until) })}`}
      </p>

      {editing ? (
        <ScheduleEditor udid={udid} zone={zone} own={schedule} shared={data?.globalSchedules ?? []} onClose={() => setEditing(false)} />
      ) : null}
    </section>
  );
}

// ---------- Editor ----------

const toMinutes = (v: string, end = false) => {
  const [h, m] = v.split(':').map(Number);
  const mins = (h || 0) * 60 + (m || 0);
  return end && mins === 0 ? 1440 : mins; // an end time of 00:00 means midnight at the end of the day
};

function ProgramEditor({ label, program, onChange }: { label: string; program: Program; onChange(p: Program): void }) {
  const set = (i: number, patch: Partial<Interval>) =>
    onChange({ ...program, intervals: program.intervals.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const add = () => {
    const last = program.intervals[program.intervals.length - 1];
    const start = Math.min(last ? last.stop : 360, 1380);
    onChange({ ...program, intervals: [...program.intervals, { start, stop: Math.min(start + 120, 1440), temp: 21 }] });
  };
  const field = 'h-10 rounded-lg border border-line bg-bg px-2 text-sm text-ink [color-scheme:dark] outline-none focus:border-heat';

  return (
    <fieldset className="flex flex-col gap-3 rounded-2xl bg-card p-4">
      <legend className="sr-only">{label}</legend>
      <span className="font-semibold">{label}</span>
      {program.intervals.map((i, n) => (
        <div key={n} className="grid grid-cols-[1fr_1fr_5.5rem_auto] items-end gap-2">
          <label className="flex flex-col gap-1 text-xs text-muted">{t('From')}
            <input type="time" step={900} value={hhmm(i.start)} onChange={(e) => set(n, { start: toMinutes(e.target.value) })} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">{t('To')}
            <input type="time" step={900} value={hhmm(i.stop % 1440)} onChange={(e) => set(n, { stop: toMinutes(e.target.value, true) })} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">°C
            <input type="number" min={5} max={35} step={0.5} value={i.temp} onChange={(e) => set(n, { temp: Number(e.target.value) })} className={field} />
          </label>
          <button type="button" aria-label={t('Remove period {n}', { n: n + 1 })} onClick={() => onChange({ ...program, intervals: program.intervals.filter((_, j) => j !== n) })}
            className="mb-0.5 rounded-lg p-2 text-muted hover:bg-card2 hover:text-ink"><Icon name="close" size={18} /></button>
        </div>
      ))}
      {program.intervals.length < 3 ? (
        <button type="button" onClick={add} className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-dashed border-line text-sm text-soft hover:border-heat hover:text-heat">
          <Icon name="plus" size={16} /> {t('Add time period')}
        </button>
      ) : null}
      <label className="flex items-center justify-between gap-3 text-sm text-soft">{t('Other times')}
        <input type="number" min={5} max={35} step={0.5} value={program.setback}
          onChange={(e) => onChange({ ...program, setback: Number(e.target.value) })} className={`${field} w-24`} />
      </label>
    </fieldset>
  );
}

function ScheduleEditor({ udid, zone, own, shared, onClose }: {
  udid: string; zone: Zone; own: Schedule; shared: Schedule[]; onClose(): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { saveLocal, saveGlobal } = useScheduleActions(udid);
  const [source, setSource] = useState<number>(own.index); // own.index (<0) or a shared index 0..4
  const [draft, setDraft] = useState<Schedule>(own);
  const [name, setName] = useState('');
  useEffect(() => { ref.current?.showModal(); }, []);

  const pick = (index: number) => {
    setSource(index);
    const s = index < 0 ? own : shared.find((x) => x.index === index);
    if (s) { setDraft(s); setName(isShared(s) ? sharedName(s) : ''); }
  };
  const problem = scheduleProblem(draft);
  const busy = saveLocal.isPending || saveGlobal.isPending;
  const done = { onSuccess: () => ref.current?.close() };
  const save = () => {
    if (problem) return;
    if (isShared(draft)) saveGlobal.mutate({ zone, schedule: draft, name: name.trim() || undefined }, done);
    else saveLocal.mutate({ zone, schedule: draft }, done);
  };

  return (
    <dialog ref={ref} onClose={onClose}
      className="m-auto max-h-[92dvh] w-[min(94vw,560px)] overflow-y-auto rounded-3xl border border-line bg-panel p-5 text-ink backdrop:bg-black/60 sm:p-6">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{t('Schedule')} · {zone.name}</h2>
          <button type="button" aria-label={t('Close')} onClick={() => ref.current?.close()} className="rounded-full p-2 hover:bg-card"><Icon name="close" /></button>
        </div>

        {shared.length ? (
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted">{t('Use')}
            <select value={source} onChange={(e) => pick(Number(e.target.value))}
              className="h-11 rounded-xl border border-line bg-card px-3 text-base font-normal text-ink outline-none focus:border-heat">
              <option value={own.index}>{t("This room's own schedule")}</option>
              {shared.map((s) => <option key={s.index} value={s.index}>{sharedName(s)} ({t('shared by rooms')})</option>)}
            </select>
          </label>
        ) : null}
        {isShared(draft) ? (
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted">{t('Shared schedule name')}
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)}
              className="h-11 rounded-xl border border-line bg-card px-3 text-base font-normal text-ink outline-none focus:border-heat" />
            <span className="text-xs font-normal">{t('Changes apply to every room that uses this shared schedule.')}</span>
          </label>
        ) : null}

        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-muted">{t('Days (tap to switch between program 1 and 2)')}</span>
          <div className="flex gap-1">
            {draft.days.map((p1, i) => (
              <button key={i} type="button" aria-label={`${DAY_NAMES[i]}: ${t(p1 ? 'Program 1' : 'Program 2')}`}
                onClick={() => setDraft({ ...draft, days: draft.days.map((d, j) => (j === i ? !d : d)) })}
                className={`flex h-11 flex-1 flex-col items-center justify-center rounded-lg text-xs font-semibold
                  ${p1 ? 'bg-heat-sel text-heat' : 'bg-[#1d2a36] text-cool'}`}>
                {DAYS[i]}<span className="text-[10px] font-normal opacity-80">{p1 ? '1' : '2'}</span>
              </button>
            ))}
          </div>
        </div>

        <ProgramEditor label={`${t('Program 1')} · ${dayList(draft.days, true)}`} program={draft.p1} onChange={(p1) => setDraft({ ...draft, p1 })} />
        <ProgramEditor label={`${t('Program 2')} · ${dayList(draft.days, false)}`} program={draft.p2} onChange={(p2) => setDraft({ ...draft, p2 })} />

        <p className="text-xs text-muted">{t('Times in 15-minute steps, up to 3 periods per program. Saving also makes the room follow this schedule.')}</p>
        {problem ? <p role="alert" className="text-sm text-heat-soft">{problem}</p> : null}
        <ErrorNote error={saveLocal.error ?? saveGlobal.error} />
        <button type="button" disabled={busy || !!problem} onClick={save}
          className="h-12 rounded-xl bg-heat font-semibold text-on-heat disabled:opacity-50">
          {busy ? t('Saving…') : t('Save schedule')}
        </button>
      </div>
    </dialog>
  );
}
