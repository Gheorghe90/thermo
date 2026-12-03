import { useState } from 'react';
import { useSession } from '@/lib/session';
import { useDocumentTitle } from '@/lib/router';
import { Icon } from '@/components/Icon';
import { Legal } from '@/components/Legal';
import { LanguagePicker } from '@/components/LanguagePicker';
import { t } from '@/lib/i18n';

export default function Login() {
  const { signIn } = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useDocumentTitle(t('Sign in'));

  const go = async (u: string, p: string) => {
    setBusy(true);
    setError(null);
    try {
      await signIn(u, p, remember);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  const field = 'h-[50px] rounded-xl border border-line bg-card px-3.5 text-base font-normal text-ink outline-none focus:border-heat';

  return (
    <div className="flex min-h-dvh flex-wrap">
      <section className="flex min-w-0 flex-[1_1_420px] flex-col justify-between gap-10 bg-[radial-gradient(80%_70%_at_30%_40%,#3A2414_0%,#0E1013_75%)] p-8 sm:p-14">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Icon name="flame" size={30} className="text-heat" />
            <span className="text-[22px] font-bold tracking-tight">Heatly</span>
          </div>
          <LanguagePicker compact />
        </div>
        <div className="flex max-w-[520px] flex-col gap-4">
          <h1 className="text-4xl leading-[1.08] font-bold tracking-tight sm:text-5xl">{t('Your TECH heating, from any screen.')}</h1>
          <p className="text-lg leading-relaxed text-soft">
            {t("Every room, the boiler and hot water in one place. Works in any browser and installs on your phone's Home Screen.")}
          </p>
        </div>
        <Legal className="max-w-[520px]" />
      </section>

      <section className="flex min-w-0 flex-[1_1_420px] items-center justify-center px-6 py-12 sm:py-14">
        <form className="flex w-full max-w-[400px] flex-col gap-[18px]" onSubmit={(e) => { e.preventDefault(); void go(username, password); }}>
          <div className="flex flex-col gap-2">
            <h2 className="text-3xl font-bold tracking-tight">{t('Sign in')}</h2>
            <p className="text-[15px] text-muted">{t('Use the same account as emodul.eu.')}</p>
          </div>
          <label className="flex flex-col gap-2 text-[13px] font-semibold text-muted">{t('Username or email')}
            <input className={field} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" required />
          </label>
          <label className="flex flex-col gap-2 text-[13px] font-semibold text-muted">{t('Password')}
            <input className={field} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
          <label className="flex min-h-11 items-center gap-2.5 text-sm text-soft">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-[18px] accent-heat" />
            {t('Keep me signed in on this device')}
          </label>
          {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
          <button type="submit" disabled={busy} className="h-[52px] rounded-[14px] bg-heat font-semibold text-on-heat disabled:opacity-60">
            {busy ? t('Signing in…') : t('Sign in')}
          </button>
          <button type="button" disabled={busy} onClick={() => void go('test', 'test')} className="h-[50px] rounded-[14px] bg-card font-medium hover:bg-card2 disabled:opacity-60">
            {t('Try the demo account')}
          </button>
          <p className="text-[13px] leading-relaxed text-muted">
            {t("Your password goes only to eModul, through this site's own server. It's never stored; only eModul's sign-in token is kept on this device.")}
          </p>
        </form>
      </section>
    </div>
  );
}
