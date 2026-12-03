import { useState } from 'react';
import type { HistoryRange, HistorySeries } from '@/api/types';
import { fmt, useHistory, useSelectedModule, type HistoryPeriod } from '@/lib/data';
import { useDocumentTitle } from '@/lib/router';
import { ErrorNote, PageHeader } from '@/components/Shell';

type Tab = HistoryRange | 'custom';
const RANGES: { key: Tab; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'custom', label: 'Custom' },
];
const MAX_DAYS = 92;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000) + 1;
const COLORS = ['#FF8A3D', '#8EC5FF', '#5CC8A1', '#C59CFF', '#F5C451', '#FF8A7A', '#7DD3FC', '#E879F9'];

// Math.min(...list) fails on very long lists (a month of data), so use loops.
const lo = (v: number[]) => v.reduce((a, b) => (b < a ? b : a), Infinity);
const hi = (v: number[]) => v.reduce((a, b) => (b > a ? b : a), -Infinity);

const stats = (s: HistorySeries) => {
  const v = s.samples.map((x) => x.v);
  return { avg: v.reduce((a, b) => a + b, 0) / v.length, min: lo(v), max: hi(v) };
};

export default function History() {
  const { module } = useSelectedModule();
  const [range, setRange] = useState<Tab>('day');
  const today = iso(new Date());
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 13 * 86_400_000)));
  const [to, setTo] = useState(today);
  // The range that is loaded; updates when the user presses Show.
  const [applied, setApplied] = useState({ from, to });
  const rangeProblem = !from || !to ? 'Pick both dates.'
    : from > to ? 'The start date must be before the end date.'
    : to > today ? "The end date can't be in the future."
    : daysBetween(from, to) > MAX_DAYS ? `Pick at most ${MAX_DAYS} days (about 3 months).` : null;
  const period: HistoryPeriod = range === 'custom' ? applied : range;
  const { data: series = [], isLoading, error } = useHistory(module?.udid, period);
  useDocumentTitle('History');

  const all = series.flatMap((s) => s.samples);
  const avg = all.length ? all.reduce((a, b) => a + b.v, 0) / all.length : undefined;

  return (
    <main className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 py-6 sm:px-8 sm:py-7">
      <PageHeader eyebrow={module?.name} title="History">
        <div role="tablist" aria-label="Range" className="flex gap-1 rounded-2xl bg-card p-1">
          {RANGES.map((r) => (
            <button key={r.key} role="tab" type="button" aria-selected={range === r.key} onClick={() => setRange(r.key)}
              className={`h-9 rounded-xl px-3 text-sm font-semibold transition sm:px-4 ${range === r.key ? 'bg-heat text-on-heat' : 'text-soft hover:text-ink'}`}>
              {r.label}
            </button>
          ))}
        </div>
      </PageHeader>

      {range === 'custom' ? (
        <form className="flex flex-wrap items-end gap-3 rounded-2xl bg-card p-4"
          onSubmit={(e) => { e.preventDefault(); if (!rangeProblem) setApplied({ from, to }); }}>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">From
            <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)}
              className="h-11 rounded-xl border border-line bg-bg px-3 text-base font-normal text-ink [color-scheme:dark] outline-none focus:border-heat" />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">To
            <input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)}
              className="h-11 rounded-xl border border-line bg-bg px-3 text-base font-normal text-ink [color-scheme:dark] outline-none focus:border-heat" />
          </label>
          <button type="submit" disabled={!!rangeProblem}
            className="h-11 rounded-xl bg-heat px-5 font-semibold text-on-heat disabled:opacity-50">Show</button>
          <p className={`basis-full text-xs ${rangeProblem ? 'text-heat-soft' : 'text-muted'}`}>
            {rangeProblem ?? `Showing ${applied.from} to ${applied.to}. Up to ${MAX_DAYS} days at a time.`}
          </p>
        </form>
      ) : null}

      <ErrorNote error={error} />
      {isLoading ? <p className="text-muted">Loading history…</p> : null}
      {!isLoading && !error && series.length === 0 ? (
        <p className="rounded-2xl bg-card p-5 text-muted">No statistics for this period. Some controllers don't record history.</p>
      ) : null}

      {series.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            <Stat label="Average" value={fmt(avg)} note="All sensors" />
            <Stat label="Sensors" value={String(series.length)} note="With data" />
            <Stat label="Lowest" value={fmt(lo(all.map((s) => s.v)))} note="In this period" />
            <Stat label="Highest" value={fmt(hi(all.map((s) => s.v)))} note="In this period" />
          </div>

          <section className="flex flex-col gap-4 rounded-3xl border border-[#1F2228] bg-panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Temperatures</h2>
              <ul className="flex flex-wrap gap-4 text-[13px] text-soft">
                {series.map((s, i) => (
                  <li key={s.id} className="flex items-center gap-1.5">
                    <span className="h-[3px] w-3.5 rounded" style={{ background: COLORS[i % COLORS.length] }} />{s.name}
                  </li>
                ))}
              </ul>
            </div>
            <Chart series={series} byTime={range === 'day'} />
          </section>

          <section className="overflow-x-auto rounded-[20px] bg-card px-5 py-1.5">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-3 font-semibold">Sensor</th><th className="font-semibold">Average</th>
                  <th className="font-semibold">Min</th><th className="font-semibold">Max</th>
                </tr>
              </thead>
              <tbody>
                {series.map((s) => {
                  const st = stats(s);
                  return (
                    <tr key={s.id} className="border-t border-line">
                      <td className="py-3">{s.name}</td><td>{fmt(st.avg)}</td><td>{fmt(st.min)}</td><td>{fmt(st.max)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <p className="text-xs text-muted">Data comes from eModul's own statistics.</p>
        </>
      ) : null}
    </main>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-[20px] bg-card p-4">
      <span className="text-[13px] text-muted">{label}</span>
      <span className="text-3xl font-semibold tabular-nums">{value}</span>
      <span className="text-xs text-muted">{note}</span>
    </div>
  );
}

/** Keeps at most `max` evenly spaced points so long ranges (a month = thousands of samples) stay fast to draw. */
const thin = <T,>(a: T[], max = 500) => (a.length <= max ? a : a.filter((_, i) => i % Math.ceil(a.length / max) === 0 || i === a.length - 1));

/** Multi-line SVG chart that scales to its container. */
function Chart({ series, byTime }: { series: HistorySeries[]; byTime: boolean }) {
  const W = 1000, H = 260, P = 10;
  const pts = series.flatMap((s) => s.samples);
  const t0 = lo(pts.map((p) => p.t)), t1 = hi(pts.map((p) => p.t));
  let v0 = lo(pts.map((p) => p.v)), v1 = hi(pts.map((p) => p.v));
  if (v1 - v0 < 2) { v0 -= 1; v1 += 1; }
  const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * W;
  const y = (v: number) => P + (1 - (v - v0) / (v1 - v0)) * (H - 2 * P);
  const label = (t: number) => new Date(t).toLocaleString(undefined,
    byTime ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' });
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => t0 + f * (t1 - t0));

  return (
    <div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[260px] w-full" role="img"
          aria-label={`Temperatures from ${fmt(v0)} to ${fmt(v1)}`}>
          {[0.2, 0.4, 0.6, 0.8].map((f) => <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="#23262C" />)}
          {series.map((s, i) => (
            <path key={s.id} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="2.5" strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              d={thin(s.samples).map((p, j) => `${j ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ')} />
          ))}
        </svg>
        <span className="absolute top-0 right-0 text-[11px] text-muted">{fmt(v1)}</span>
        <span className="absolute right-0 bottom-0 text-[11px] text-muted">{fmt(v0)}</span>
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted">
        {ticks.map((t) => <span key={t}>{label(t)}</span>)}
      </div>
    </div>
  );
}
