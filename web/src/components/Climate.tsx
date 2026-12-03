import { isHeating, type Zone } from '@/api/types';
import { fmt } from '@/lib/data';
import { t } from '@/lib/i18n';
import { Link } from '@/lib/router';
import { describe, placeLabel, usePlace, useWeather } from '@/lib/weather';
import { roomStatus } from './RoomCard';

/** The room's measured temperature, shown big: the number people actually look for. */
export function RoomNow({ zone }: { zone: Zone }) {
  const heating = isHeating(zone);
  return (
    <div className={`flex min-w-0 flex-col justify-between gap-2 rounded-[22px] p-4 @[34rem]:p-5
      ${heating ? 'bg-[linear-gradient(150deg,#4A2A12,#1B1E23_75%)] ring-1 ring-heat/40' : 'bg-card ring-1 ring-line'}`}>
      <span className="text-xs font-semibold tracking-wider text-soft uppercase">{t('In the room now')}</span>
      <span className="text-[46px] leading-none font-semibold tabular-nums tracking-tighter @[34rem]:text-[64px]">{fmt(zone.current)}</span>
      <span className="flex flex-col gap-0.5 text-[13px]">
        <span className={heating ? 'text-heat-soft' : 'text-muted'}>{roomStatus(zone)}</span>
        {zone.humidity != null ? <span className="text-muted">{t('{n}% humidity', { n: zone.humidity })}</span> : null}
      </span>
    </div>
  );
}

/** Outside temperature for the place chosen in Settings (Open-Meteo). */
export function Outside({ compact = false }: { compact?: boolean }) {
  const place = usePlace();
  const { data, error, isLoading } = useWeather(place);

  if (!place) {
    return (
      <Link to="/settings#weather"
        className={`flex min-w-0 flex-col justify-center gap-1.5 rounded-[22px] border-2 border-dashed border-line text-soft hover:border-heat hover:text-heat
          ${compact ? 'px-4 py-2.5' : 'p-4 @[34rem]:p-5'}`}>
        <span className="text-xs font-semibold tracking-wider uppercase">{t('Outside')}</span>
        <span className="text-sm">{t('Choose your town to see the outside temperature')}</span>
      </Link>
    );
  }

  const w = data ? describe(data.code) : null;

  if (compact) {
    return (
      <Link to="/settings#weather" title={placeLabel(place)}
        className="flex items-center gap-3 rounded-2xl bg-card px-4 py-2.5 hover:bg-card2">
        {w ? <WeatherSymbol kind={w.kind} day={data!.isDay} size={30} /> : null}
        <span className="flex flex-col leading-tight">
          <span className="text-[11px] font-semibold tracking-wider text-muted uppercase">{t('Outside')} · {place.name}</span>
          <span className="text-xl font-semibold tabular-nums">{data ? fmt(data.temp) : isLoading ? '…' : '--'}</span>
        </span>
      </Link>
    );
  }

  return (
    <div className="flex min-w-0 flex-col justify-between gap-2 rounded-[22px] bg-card p-4 ring-1 ring-line sm:p-5">
      <span className="flex items-center justify-between gap-2">
        <span className="truncate text-xs font-semibold tracking-wider text-soft uppercase">{t('Outside')}</span>
        {w ? <WeatherSymbol kind={w.kind} day={data!.isDay} size={28} /> : null}
      </span>
      <span className="text-[40px] leading-none font-semibold tabular-nums tracking-tighter text-cool @[34rem]:text-[48px]">
        {data ? fmt(data.temp) : isLoading ? '…' : '--'}
      </span>
      <span className="flex flex-col gap-0.5 text-[13px] text-muted">
        {data && w ? (
          <>
            <span className="text-soft">{t(w.label)} · {t('feels like {t}', { t: fmt(data.feels) })}</span>
            {data.min != null && data.max != null ? <span>{t('Today {min} … {max}', { min: fmt(data.min), max: fmt(data.max) })}</span> : null}
          </>
        ) : error ? <span className="text-heat-soft">{t('Weather not available right now.')}</span> : null}
        <Link to="/settings#weather" className="truncate hover:text-heat" title={t('Change place')}>{placeLabel(place)}</Link>
      </span>
    </div>
  );
}

/** Small drawn weather symbols (no images, no emoji). */
export function WeatherSymbol({ kind, day = true, size = 28 }: { kind: ReturnType<typeof describe>['kind']; day?: boolean; size?: number }) {
  const sun = day
    ? <g stroke="#F5C451" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4.2" fill="#F5C451" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></g>
    : <path d="M15.5 4.5a7.5 7.5 0 1 0 4 12.5 6 6 0 0 1-4-12.5z" fill="#C7CAD3" />;
  const cloud = (x = 0, y = 0, fill = '#9BA1AB') => (
    <path transform={`translate(${x} ${y})`} d="M7 19h10.5a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8.3 10.5 4.3 4.3 0 0 0 7 19z" fill={fill} />
  );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      {kind === 'clear' ? sun : null}
      {kind === 'partly' ? <><g transform="translate(-3 -3) scale(.85)">{sun}</g>{cloud(1, 1, '#C7CAD3')}</> : null}
      {kind === 'cloudy' ? cloud(0, -1) : null}
      {kind === 'fog' ? <g stroke="#9BA1AB" strokeWidth="2" strokeLinecap="round"><path d="M4 9h16M3 13h18M5 17h14" /></g> : null}
      {kind === 'rain' ? <>{cloud(0, -4)}<g stroke="#8EC5FF" strokeWidth="2" strokeLinecap="round"><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3" /></g></> : null}
      {kind === 'snow' ? <>{cloud(0, -4)}<g fill="#F2F3F5"><circle cx="8" cy="19.5" r="1.3" /><circle cx="12" cy="21" r="1.3" /><circle cx="16" cy="19.5" r="1.3" /></g></> : null}
      {kind === 'storm' ? <>{cloud(0, -4, '#6B717B')}<path d="M12.5 15l-3 4.5h3l-1.5 4 4-5.5h-3l1.5-3z" fill="#F5C451" /></> : null}
    </svg>
  );
}
