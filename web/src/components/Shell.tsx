import { Link, usePath } from '@/lib/router';
import { useSession } from '@/lib/session';
import { useAlarms, useSelectedModule } from '@/lib/data';
import { Icon, type IconName } from './Icon';
import { t } from '@/lib/i18n';

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/history', label: 'History', icon: 'chart' },
  { to: '/alerts', label: 'Alerts', icon: 'bell' },
  { to: '/devices', label: 'Devices', icon: 'chip' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

const isActive = (path: string, to: string) =>
  to === '/' ? path === '/' || path.startsWith('/room/') : to === '/settings' ? path.startsWith(to) || path.startsWith('/controller') : path.startsWith(to);

/** Sidebar on large screens, bottom tab bar on phones. */
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePath();
  const { session, signOut } = useSession();
  const { module } = useSelectedModule();
  const { data: alarms = [] } = useAlarms(module?.udid);
  const unread = alarms.filter((a) => !a.confirmed).length;

  return (
    <div className="min-h-dvh lg:flex">
      <nav aria-label={t('Main')} className="hidden w-[248px] shrink-0 flex-col gap-1.5 border-r border-[#1F2228] bg-[#121418] px-4 py-6 lg:flex">
        <div className="flex items-center gap-2.5 px-2.5 pb-5">
          <Icon name="flame" size={28} className="text-heat" />
          <span className="text-xl font-bold tracking-tight">Heatly</span>
        </div>
        {NAV.map((n) => {
          const active = isActive(path, n.to);
          return (
            <Link key={n.to} to={n.to} aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition
                ${active ? 'bg-heat-sel font-semibold text-heat' : 'text-soft hover:bg-card hover:text-ink'}`}>
              <Icon name={n.icon} />
              {t(n.label)}
              {n.to === '/alerts' && unread > 0 ? (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-heat px-1.5 text-xs font-bold text-on-heat">{unread}</span>
              ) : null}
            </Link>
          );
        })}
        <div className="flex-1" />
        <div className="flex items-center gap-2.5 rounded-2xl bg-card py-3 pr-2 pl-3">
          <span className="flex size-[34px] items-center justify-center rounded-full bg-heat-bg font-bold text-heat">
            {session?.username.slice(0, 1).toUpperCase()}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[13px] font-semibold">{session?.username}</span>
            <span className="text-xs text-muted">{t('eModul account')}</span>
          </span>
          <button type="button" onClick={signOut} title={t('Sign out')} aria-label={t('Sign out')}
            className="ml-auto flex size-9 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-card2 hover:text-danger">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </nav>

      <div className="min-w-0 flex-1 pb-24 lg:pb-0">{children}</div>

      <nav aria-label={t('Main')} className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-[#23262C] bg-tabbar/95 pt-2 pb-[max(env(safe-area-inset-bottom),10px)] backdrop-blur lg:hidden">
        {NAV.map((n) => {
          const active = isActive(path, n.to);
          return (
            <Link key={n.to} to={n.to} aria-current={active ? 'page' : undefined}
              className={`relative flex min-w-14 flex-col items-center gap-1 text-[11px] ${active ? 'font-semibold text-heat' : 'text-muted'}`}>
              <Icon name={n.icon} size={24} />
              {t(n.label)}
              {n.to === '/alerts' && unread > 0 ? <span className="absolute top-0 right-4 size-2 rounded-full bg-heat" aria-label={t('{n} unread', { n: unread })} /> : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-col gap-1">
        {eyebrow ? <span className="text-sm text-muted">{eyebrow}</span> : null}
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      </div>
      {children}
    </header>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="flex items-center gap-2 text-sm text-heat-soft">
      <Icon name="alert" size={18} /> {error instanceof Error ? error.message : String(error)}
    </p>
  );
}
