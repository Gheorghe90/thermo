import { useRef } from 'react';
import { fmt } from '@/lib/data';
import { t } from '@/lib/i18n';

const MIN = 5;
const MAX = 35;
const STEP = 0.5;
const SWEEP = 270;
const START = 135; // degrees; 0 = 3 o'clock, clockwise; arc starts bottom-left
const R = 108;
const C = 2 * Math.PI * R;
const ARC = (SWEEP / 360) * C;

/** Draggable 270° temperature dial. Also works with arrow keys (it's an ARIA slider). */
export function Dial({ value, onChange, disabled, status, subtitle }: {
  value: number; onChange(v: number): void; disabled?: boolean; status: string; subtitle?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const fraction = (value - MIN) / (MAX - MIN);
  const clamp = (v: number) => Math.min(MAX, Math.max(MIN, Math.round(v / STEP) * STEP));

  const fromPointer = (e: React.PointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box || disabled) return;
    const x = e.clientX - (box.left + box.width / 2);
    const y = e.clientY - (box.top + box.height / 2);
    let deg = (Math.atan2(y, x) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    let rel = deg - START;
    if (rel < 0) rel += 360;
    if (rel > SWEEP) rel = rel > SWEEP + (360 - SWEEP) / 2 ? 0 : SWEEP;
    const v = clamp(MIN + (rel / SWEEP) * (MAX - MIN));
    if (v !== value) {
      navigator.vibrate?.(5);
      onChange(v);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (disabled) return;
    const d = { ArrowUp: STEP, ArrowRight: STEP, ArrowDown: -STEP, ArrowLeft: -STEP, PageUp: 1, PageDown: -1 }[e.key];
    if (d) { e.preventDefault(); onChange(clamp(value + d)); }
    if (e.key === 'Home') onChange(MIN);
    if (e.key === 'End') onChange(MAX);
  };

  const knob = ((START + fraction * SWEEP) * Math.PI) / 180;

  return (
    <div className={`relative mx-auto aspect-square w-full max-w-[280px] select-none ${disabled ? 'opacity-40' : ''}`}>
      <svg
        ref={ref}
        viewBox="0 0 260 260"
        className="absolute inset-0 h-full w-full touch-none rounded-full outline-none focus-visible:ring-4 focus-visible:ring-heat/40"
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={t('Target temperature')}
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        aria-valuenow={value}
        aria-valuetext={fmt(value)}
        aria-disabled={disabled}
        onKeyDown={onKey}
        onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); fromPointer(e); }}
        onPointerMove={(e) => { if (e.buttons) fromPointer(e); }}
      >
        <defs>
          <linearGradient id="dial-grad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#FFC371" />
            <stop offset="1" stopColor="#FF5F2E" />
          </linearGradient>
        </defs>
        <g transform={`rotate(${START} 130 130)`}>
          <circle cx="130" cy="130" r={R} fill="none" stroke="#23262C" strokeWidth="20" strokeLinecap="round" strokeDasharray={`${ARC} ${C}`} />
          <circle cx="130" cy="130" r={R} fill="none" stroke="url(#dial-grad)" strokeWidth="20" strokeLinecap="round"
            strokeDasharray={`${Math.max(0.01, fraction * ARC)} ${C}`} className="transition-[stroke-dasharray] duration-150" />
        </g>
        <circle cx={130 + R * Math.cos(knob)} cy={130 + R * Math.sin(knob)} r="8" fill="#fff" />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5">
        <span className="text-xs font-semibold tracking-wider text-heat-soft">{status.toUpperCase()}</span>
        <span className="text-6xl font-semibold tabular-nums tracking-tighter">{fmt(value)}</span>
        {subtitle ? <span className="text-sm text-muted">{subtitle}</span> : null}
      </div>
    </div>
  );
}
