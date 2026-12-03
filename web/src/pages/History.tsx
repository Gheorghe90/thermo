import { locale, t } from '@/lib/i18n';
import { useRef, useState } from 'react';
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
  const rangeProblem = !from || !to ? t('Pick both dates.')
    : from > to ? t('The start date must be before the end date.')
    : to > today ? t("The end date can't be in the future.")
    : daysBetween(from, to) > MAX_DAYS ? t('Pick at most {n} days (about 3 months).', { n: MAX_DAYS }) : null;
  const period: HistoryPeriod = range === 'custom' ? applied : range;
  const { data: series = [], isLoading, error } = useHistory(module?.udid, period);
  useDocumentTitle(t('History'));

  const all = series.flatMap((s) => s.samples);
  const avg = all.length ? all.reduce((a, b) => a + b.v, 0) / all.length : undefined;

  return (
    <main className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 py-6 sm:px-8 sm:py-7">
      <PageHeader eyebrow={module?.name} title={t('History')}>
        <div role="tablist" aria-label={t('Range')} className="flex gap-1 rounded-2xl bg-card p-1">
          {RANGES.map((r) => (
            <button key={r.key} role="tab" type="button" aria-selected={range === r.key} onClick={() => setRange(r.key)}
              className={`h-9 rounded-xl px-3 text-sm font-semibold transition sm:px-4 ${range === r.key ? 'bg-heat text-on-heat' : 'text-soft hover:text-ink'}`}>
              {t(r.label)}
            </button>
          ))}
        </div>
      </PageHeader>

      {range === 'custom' ? (
        <form className="flex flex-wrap items-end gap-3 rounded-2xl bg-card p-4"
          onSubmit={(e) => { e.preventDefault(); if (!rangeProblem) setApplied({ from, to }); }}>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">{t('From')}
            <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)}
              className="h-11 rounded-xl border border-line bg-bg px-3 text-base font-normal text-ink [color-scheme:dark] outline-none focus:border-heat" />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">{t('To')}
            <input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)}
              className="h-11 rounded-xl border border-line bg-bg px-3 text-base font-normal text-ink [color-scheme:dark] outline-none focus:border-heat" />
          </label>
          <button type="submit" disabled={!!rangeProblem}
            className="h-11 rounded-xl bg-heat px-5 font-semibold text-on-heat disabled:opacity-50">{t('Show')}</button>
          <p className={`basis-full text-xs ${rangeProblem ? 'text-heat-soft' : 'text-muted'}`}>
            {rangeProblem ?? t('Showing {from} to {to}. Up to {n} days at a time.', { from: applied.from, to: applied.to, n: MAX_DAYS })}
          </p>
        </form>
      ) : null}

      <ErrorNote error={error} />
      {isLoading ? <p className="text-muted">{t('Loading history…')}</p> : null}
      {!isLoading && !error && series.length === 0 ? (
        <p className="rounded-2xl bg-card p-5 text-muted">{t("No statistics for this period. Some controllers don't record history.")}</p>
      ) : null}

      {series.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            <Stat label={t('Average')} value={fmt(avg)} note={t('All sensors')} />
            <Stat label={t('Sensors')} value={String(series.length)} note={t('With data')} />
            <Stat label={t('Lowest')} value={fmt(lo(all.map((s) => s.v)))} note={t('In this period')} />
            <Stat label={t('Highest')} value={fmt(hi(all.map((s) => s.v)))} note={t('In this period')} />
          </div>

          <section className="flex flex-col gap-4 rounded-3xl border border-[#1F2228] bg-panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{t('Temperatures')}</h2>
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
                  <th className="py-3 font-semibold">{t('Sensor')}</th><th className="font-semibold">{t('Average')}</th>
                  <th className="font-semibold">{t('Min')}</th><th className="font-semibold">{t('Max')}</th>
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
          <p className="text-xs text-muted">{t("Data comes from eModul's own statistics.")}</p>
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

/** Round step for the temperature lines: the smallest of 0.5/1/2/5/10… that gives at most 6 lines. */
function niceTicks(min: number, max: number) {
  const steps = [0.5, 1, 2, 5, 10, 20, 50, 100];
  const step = steps.find((st) => (Math.ceil(max / st) - Math.floor(min / st)) <= 6) ?? 200;
  const from = Math.floor(min / step) * step, to = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = from; v <= to + 1e-9; v += step) ticks.push(Math.round(v * 10) / 10);
  return { from, to, ticks };
}

/** Value of a series at time t (the nearest sample, if it is close enough). */
function valueAt(s: HistorySeries, t: number, maxGap: number) {
  const a = s.samples;
  let lo = 0, hi = a.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (a[mid].t < t) lo = mid; else hi = mid; }
  const best = Math.abs(a[lo].t - t) <= Math.abs(a[hi].t - t) ? a[lo] : a[hi];
  return Math.abs(best.t - t) <= maxGap ? best.v : undefined;
}

/** Multi-line SVG chart with labelled temperature lines; hover or touch shows the exact values. */
function Chart({ series, byTime }: { series: HistorySeries[]; byTime: boolean }) {
  const W = 1000, H = 260;
  const box = useRef<HTMLDivElement>(null);
  const [hoverT, setHoverT] = useState<number | null>(null);
  const pts = series.flatMap((s) => s.samples);
  const t0 = lo(pts.map((p) => p.t)), t1 = hi(pts.map((p) => p.t));
  const { from: v0, to: v1, ticks: vTicks } = niceTicks(lo(pts.map((p) => p.v)), hi(pts.map((p) => p.v)));
  const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * W;
  const y = (v: number) => (1 - (v - v0) / (v1 - v0 || 1)) * H;
  const when = (ms: number, full = false) => new Date(ms).toLocaleString(locale,
    full ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
      : byTime ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' });
  const tTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => t0 + f * (t1 - t0));
  const deg = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(1)}°`;

  const onMove = (e: React.PointerEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    setHoverT(t0 + f * (t1 - t0));
  };
  const gap = (t1 - t0) / 40 || 60_000;
  const readings = hoverT == null ? [] : series.map((s, i) => ({ s, i, v: valueAt(s, hoverT, gap) })).filter((r) => r.v != null);
  const hoverLeft = hoverT == null ? 0 : (x(hoverT) / W) * 100;

  return (
    <div className="flex gap-2">
      {/* Temperature labels, one per line */}
      <div className="relative h-[260px] w-9 shrink-0 text-right text-[11px] text-muted tabular-nums" aria-hidden>
        {vTicks.map((v) => (
          <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${(y(v) / H) * 100}%` }}>{deg(v)}</span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div ref={box} className="relative h-[260px] touch-pan-y"
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHoverT(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full overflow-visible" role="img"
            aria-label={t('Temperatures between {a} and {b}', { a: deg(v0), b: deg(v1) })}>
            {vTicks.map((v) => <line key={v} x1="0" x2={W} y1={y(v)} y2={y(v)} stroke="#2A2D33" vectorEffect="non-scaling-stroke" />)}
            {series.map((s, i) => (
              <path key={s.id} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="2.5" strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                d={thin(s.samples).map((p, j) => `${j ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ')} />
            ))}
          </svg>
          {hoverT != null ? (
            <>
              <span className="pointer-events-none absolute inset-y-0 w-px bg-soft/50" style={{ left: `${hoverLeft}%` }} />
              {readings.map((r) => (
                <span key={r.s.id} className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-panel"
                  style={{ left: `${hoverLeft}%`, top: `${(y(r.v!) / H) * 100}%`, background: COLORS[r.i % COLORS.length] }} />
              ))}
              <div className={`pointer-events-none absolute top-1 z-10 min-w-36 rounded-xl border border-line bg-panel/95 px-3 py-2 text-xs shadow-xl
                ${hoverLeft > 60 ? '-translate-x-[calc(100%+10px)]' : 'translate-x-[10px]'}`} style={{ left: `${hoverLeft}%` }}>
                <div className="mb-1 font-semibold text-soft">{when(hoverT, true)}</div>
                {readings.length ? readings.map((r) => (
                  <div key={r.s.id} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-muted">
                      <span className="h-[3px] w-3 rounded" style={{ background: COLORS[r.i % COLORS.length] }} />{r.s.name}
                    </span>
                    <span className="font-semibold tabular-nums">{fmt(r.v)}</span>
                  </div>
                )) : <div className="text-muted">{t('No reading here')}</div>}
              </div>
            </>
          ) : null}
        </div>
        <div className="mt-2 flex justify-between text-xs text-muted">
          {tTicks.map((t) => <span key={t}>{when(t)}</span>)}
        </div>
      </div>
    </div>
  );
}
