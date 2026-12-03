import { lang, LANGS, setLang } from '@/lib/i18n';

/** Română / Русский / English. Choosing one reloads the page in that language. */
export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Language / Limba / Язык"
      className={`flex w-fit gap-1 rounded-2xl ${compact ? '' : 'bg-card p-1'}`}>
      {LANGS.map((l) => (
        <button key={l.code} type="button" role="radio" aria-checked={lang === l.code} onClick={() => { if (lang !== l.code) setLang(l.code); }}
          className={`h-9 rounded-xl px-3.5 text-sm font-semibold transition
            ${lang === l.code ? 'bg-heat text-on-heat' : compact ? 'text-soft hover:bg-card hover:text-ink' : 'text-soft hover:text-ink'}`}>
          {l.label}
        </button>
      ))}
    </div>
  );
}
