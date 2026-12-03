import { useAlarms, useConfirmAlarm, useSelectedModule } from '@/lib/data';
import { useDocumentTitle } from '@/lib/router';
import { Icon } from '@/components/Icon';
import { ErrorNote, PageHeader } from '@/components/Shell';
import { locale, t } from '@/lib/i18n';

const tone = (kind: string) => {
  const k = kind.toLowerCase();
  if (k.includes('alarm')) return 'text-[#FF6B5A]';
  if (k.includes('warn')) return 'text-warn';
  return 'text-cool';
};

export default function Alerts() {
  const { module } = useSelectedModule();
  const { data: alarms = [], isLoading, error } = useAlarms(module?.udid);
  const confirm = useConfirmAlarm(module?.udid);
  useDocumentTitle(t('Alerts'));

  return (
    <main className="mx-auto flex max-w-[900px] flex-col gap-6 px-5 py-6 sm:px-8 sm:py-7">
      <PageHeader eyebrow={module?.name} title={t('Alerts')} />
      <ErrorNote error={error ?? confirm.error} />
      {isLoading ? <p className="text-muted">{t('Loading alerts…')}</p> : null}
      {!isLoading && !error && alarms.length === 0 ? (
        <p className="rounded-2xl bg-card p-5 text-muted">{t('No alerts in the last 30 days.')}</p>
      ) : null}

      <ul className="flex flex-col gap-2.5">
        {alarms.map((a) => (
          <li key={a.id} className={`flex items-start gap-3 rounded-[20px] bg-card p-4 ${a.confirmed ? 'opacity-60' : ''}`}>
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#23262C] ${tone(a.kind)}`}>
              <Icon name={a.kind.toLowerCase().includes('notif') ? 'bell' : 'alert'} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className={a.confirmed ? '' : 'font-semibold'}>{a.title}</span>
              {a.date ? <span className="text-xs text-muted">{new Date(a.date).toLocaleString(locale)}</span> : null}
            </div>
            {!a.confirmed ? (
              <button type="button" disabled={confirm.isPending} onClick={() => confirm.mutate(a.id)}
                className="shrink-0 rounded-lg px-3 py-2 text-sm text-heat hover:bg-card2 disabled:opacity-50">
                {t('Mark read')}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </main>
  );
}
