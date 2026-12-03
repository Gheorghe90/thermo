import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { lang, locale, t } from './i18n';

/**
 * Outside weather from Open-Meteo (open-meteo.com): free, no API key, called straight from the browser.
 * The place is chosen by the user in Settings and kept in this browser only.
 */
export type Place = { name: string; region?: string; country?: string; lat: number; lon: number };

const KEY = 'heatly.place';
const EVENT = 'heatly-place';

function read(): Place | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return p && typeof p.lat === 'number' && typeof p.lon === 'number' ? p : null;
  } catch { return null; }
}
let cached = read();

export function setPlace(p: Place | null) {
  try { p ? localStorage.setItem(KEY, JSON.stringify(p)) : localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  cached = p;
  window.dispatchEvent(new Event(EVENT));
}

export function usePlace(): Place | null {
  return useSyncExternalStore(
    (cb) => { window.addEventListener(EVENT, cb); window.addEventListener('storage', cb); return () => { window.removeEventListener(EVENT, cb); window.removeEventListener('storage', cb); }; },
    () => cached,
  );
}

export const placeLabel = (p: Place) => [p.name, p.region !== p.name ? p.region : undefined, p.country].filter(Boolean).join(', ');

/** Find places by name (or postcode) in the site language. */
export async function searchPlaces(q: string): Promise<Place[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?count=8&format=json&language=${lang}&name=${encodeURIComponent(q.trim())}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(t('Could not search places ({status}).', { status: res.status }));
  const data = (await res.json()) as { results?: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }[] };
  return (data.results ?? []).map((r) => ({ name: r.name, region: r.admin1, country: r.country, lat: r.latitude, lon: r.longitude }));
}

export type Weather = {
  temp: number; feels: number; humidity: number; code: number; isDay: boolean;
  min?: number; max?: number; time: string;
  /** The next days, starting tomorrow. */
  days: Day[];
};
export type Day = { date: string; weekday: string; code: number; min: number; max: number; rain?: number };

export function useWeather(place: Place | null) {
  return useQuery({
    queryKey: ['weather', place?.lat, place?.lon],
    enabled: !!place,
    staleTime: 10 * 60_000,
    refetchInterval: 15 * 60_000,
    queryFn: async (): Promise<Weather> => {
      const p = place!;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(4)}&longitude=${p.lon.toFixed(4)}`
        + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day'
        + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=auto';
      const res = await fetch(url);
      if (!res.ok) throw new Error(t('Weather service error ({status}).', { status: res.status }));
      const d = await res.json();
      const c = d.current ?? {};
      const daily = d.daily ?? {};
      const fmtDay = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
      const days: Day[] = (daily.time ?? []).slice(1).map((date: string, i: number) => ({
        date, weekday: fmtDay.format(new Date(`${date}T12:00:00Z`)).replace('.', ''),
        code: daily.weather_code?.[i + 1], min: daily.temperature_2m_min?.[i + 1], max: daily.temperature_2m_max?.[i + 1],
        rain: daily.precipitation_probability_max?.[i + 1] ?? undefined,
      }));
      return {
        days,
        temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m,
        code: c.weather_code, isDay: c.is_day === 1, time: c.time,
        min: d.daily?.temperature_2m_min?.[0], max: d.daily?.temperature_2m_max?.[0],
      };
    },
  });
}

/** WMO weather code → short English label (translated with t) and an emoji-free symbol key. */
export function describe(code: number): { label: string; kind: 'clear' | 'partly' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm' } {
  if (code === 0) return { label: 'Clear', kind: 'clear' };
  if (code <= 2) return { label: 'Partly cloudy', kind: 'partly' };
  if (code === 3) return { label: 'Cloudy', kind: 'cloudy' };
  if (code === 45 || code === 48) return { label: 'Fog', kind: 'fog' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', kind: 'rain' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Rain', kind: 'rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snow', kind: 'snow' };
  if (code >= 95) return { label: 'Thunderstorm', kind: 'storm' };
  return { label: 'Cloudy', kind: 'cloudy' };
}
