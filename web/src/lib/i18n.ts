import { DICT } from './i18n-dict';

/** Site languages. English is the source text; Romanian and Russian come from i18n-dict.ts. */
export type Lang = 'en' | 'ro' | 'ru';
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'ro', label: 'Română' },
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
];

const KEY = 'heatly.lang';

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'ro' || saved === 'ru') return saved;
  } catch { /* storage unavailable */ }
  const nav = (typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : []).map((l) => l.toLowerCase());
  for (const l of nav) {
    if (l.startsWith('ro') || l.startsWith('mo')) return 'ro';
    if (l.startsWith('ru')) return 'ru';
    if (l.startsWith('en')) return 'en';
  }
  return 'en';
}

/** The language for this page load. Changing it reloads the page (simple and keeps every label consistent). */
export const lang: Lang = detect();
export const locale = { en: 'en-GB', ro: 'ro-RO', ru: 'ru-RU' }[lang];
if (typeof document !== 'undefined') document.documentElement.lang = lang;

export function setLang(l: Lang) {
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  location.reload();
}

/**
 * Translate an English phrase. Placeholders like {name} are filled from `vars`.
 * Missing translations fall back to English, so nothing ever shows blank.
 */
export function t(text: string, vars?: Record<string, string | number | undefined>): string {
  const entry = lang === 'en' ? undefined : DICT[text];
  let out = entry ? entry[lang === 'ro' ? 0 : 1] : text;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v ?? ''));
  return out;
}

/** Short weekday names, Monday first, in the current language. */
export const WEEKDAYS_SHORT = { en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], ro: ['Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ', 'Du'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] }[lang];
export const WEEKDAYS = {
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  ro: ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'],
  ru: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
}[lang];
