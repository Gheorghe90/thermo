import { t } from '@/lib/i18n';
import { useEffect, useRef, useState } from 'react';
import type { Module } from '@/api/types';
import { useControllerActions, useModuleSettings, useSelectedModule } from '@/lib/data';
import { useSession } from '@/lib/session';
import { Link, useDocumentTitle } from '@/lib/router';
import { Legal } from '@/components/Legal';
import { LanguagePicker } from '@/components/LanguagePicker';
import { Icon } from '@/components/Icon';
import { ErrorNote, PageHeader } from '@/components/Shell';
import { placeLabel, searchPlaces, setPlace, usePlace, type Place } from '@/lib/weather';

export default function Settings() {
  const { session, signOut } = useSession();
  const { module, modules, select } = useSelectedModule();
  const { makeDefault, forceSync } = useControllerActions();
  const [adding, setAdding] = useState(false);
  useDocumentTitle(t('Settings'));

  return (
    <main className="mx-auto flex max-w-[900px] flex-col gap-6 px-5 py-6 sm:px-8 sm:py-7">
      <PageHeader title={t('Settings')} />

      <section className="flex flex-col gap-3">
        <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{t('Controllers')}</h2>
        <ul className="flex flex-col gap-2">
          {modules.map((m) => {
            const current = m.udid === module?.udid;
            return (
              <li key={m.udid} className={`flex items-center gap-2 rounded-2xl border-2 py-2 pr-2 pl-4 ${current ? 'border-heat bg-heat-sel' : 'border-transparent bg-card'}`}>
                <button type="button" onClick={() => select(m.udid)} aria-pressed={current} className="flex min-h-11 flex-1 flex-col items-start justify-center text-left">
                  <span className="font-semibold">{m.name}</span>
                  <span className="text-xs text-muted">{m.type?.replace(/_/g, ' ')}{current ? ` · ${t('showing now')}` : ''}</span>
                </button>
                <button type="button" onClick={() => makeDefault.mutate(m.udid)} disabled={makeDefault.isPending}
                  aria-label={m.default ? t('{name} is the default controller', { name: m.name }) : t('Make {name} the default', { name: m.name })}
                  className={`flex size-11 items-center justify-center rounded-xl hover:bg-card2 ${m.default ? 'text-warn' : 'text-muted'}`}>
                  <Icon name="star" filled={!!m.default} />
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted">★ {t('The default controller opens first.')}</p>
        <ErrorNote error={makeDefault.error} />
        {adding ? <AddController onDone={() => setAdding(false)} /> : (
          <button type="button" onClick={() => setAdding(true)}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line text-soft hover:border-heat hover:text-heat">
            <Icon name="plus" /> {t('Add a controller')}
          </button>
        )}
      </section>

      {module ? <ThisController module={module} /> : null}

      <WeatherPlace />

      <section className="flex flex-col gap-3">
        <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{t('Data')}</h2>
        <button type="button" disabled={!module || forceSync.isPending} onClick={() => module && forceSync.mutate(module.udid)}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-card font-medium hover:bg-card2 disabled:opacity-50">
          <Icon name="refresh" size={18} /> {forceSync.isPending ? t('Requesting…') : t('Refresh from controller')}
        </button>
        <p className="text-xs text-muted">
          {forceSync.isSuccess ? t('Requested. New data arrives within a minute.') : t('Asks the controller to send fresh data. Allowed once every 15 minutes.')}
        </p>
        <ErrorNote error={forceSync.error} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{t('Language')}</h2>
        <LanguagePicker />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{t('Account')}</h2>
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4">
          <span className="flex flex-col"><span className="font-semibold">{session?.username}</span><span className="text-xs text-muted">{t('eModul account')}</span></span>
          <button type="button" onClick={signOut} className="flex items-center gap-2 rounded-xl px-3 py-2 text-danger hover:bg-card2">
            <Icon name="logout" size={18} /> {t('Sign out')}
          </button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{t('About')}</h2>
        <div className="flex flex-col gap-2 rounded-2xl bg-card p-4 text-sm text-soft">
          <Legal />
          <a href="https://github.com/Gheorghe90/thermo" target="_blank" rel="noreferrer" className="w-fit text-heat">{t('Source code on GitHub')}</a>
        </div>
      </section>
    </main>
  );
}

/** Where the outside temperature comes from. Stored in this browser only. */
function WeatherPlace() {
  const place = usePlace();
  const ref = useRef<HTMLElement>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (location.hash === '#weather') ref.current?.scrollIntoView({ block: 'start' }); }, []);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setBusy(true); setError(null);
    try { setResults(await searchPlaces(q)); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  const pick = (p: Place) => { setPlace(p); setResults(null); setQ(''); };
  const useMine = () => {
    if (!navigator.geolocation) return setError(t('This browser cannot share its location.'));
    setBusy(true); setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setBusy(false); pick({ name: t('My location'), lat: pos.coords.latitude, lon: pos.coords.longitude }); },
      () => { setBusy(false); setError(t('Location was not shared. Search for your town instead.')); },
      { timeout: 10_000, maximumAge: 3_600_000 },
    );
  };

  return (
    <section id="weather" ref={ref} className="flex scroll-mt-6 flex-col gap-3">
      <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{t('Outside temperature')}</h2>
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4">
        {place ? (
          <div className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-semibold">{placeLabel(place)}</span>
              <span className="text-xs text-muted">{place.lat.toFixed(2)}, {place.lon.toFixed(2)}</span>
            </span>
            <button type="button" onClick={() => setPlace(null)} className="shrink-0 rounded-lg px-2 py-1.5 text-sm text-danger hover:bg-card2">{t('Remove')}</button>
          </div>
        ) : <p className="text-sm text-soft">{t('Pick your town to show the outside temperature next to your rooms.')}</p>}

        <form onSubmit={search} className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Town or village, e.g. Chișinău')} aria-label={t('Search for a place')}
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 text-base text-ink outline-none focus:border-heat" />
          <button type="submit" disabled={busy || q.trim().length < 2} className="h-11 shrink-0 rounded-xl bg-card2 px-4 text-sm font-semibold hover:bg-line disabled:opacity-50">
            {busy ? '…' : t('Search')}
          </button>
        </form>
        {results ? (
          results.length ? (
            <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-xl bg-card2">
              {results.map((r) => (
                <li key={`${r.lat},${r.lon}`}>
                  <button type="button" onClick={() => pick(r)} className="flex w-full flex-col items-start px-4 py-2.5 text-left hover:bg-line">
                    <span className="font-medium">{r.name}</span>
                    <span className="text-xs text-muted">{[r.region, r.country].filter(Boolean).join(', ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">{t('No places found. Try another spelling.')}</p>
        ) : null}
        <button type="button" onClick={useMine} disabled={busy} className="w-fit text-sm text-heat hover:underline disabled:opacity-50">{t('Use my current location')}</button>
        <ErrorNote error={error} />
        <p className="text-xs text-muted">
          {t('Weather data by')} <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="text-soft underline">Open-Meteo.com</a> (CC BY 4.0). {t('Your place is saved only in this browser.')}
        </p>
      </div>
    </section>
  );
}

/** Name, alert email, controller menus and removal for the controller being shown. */
function ThisController({ module }: { module: Module }) {
  const { rename, alertEmail, remove } = useModuleSettings();
  const [name, setName] = useState(module.name);
  const [email, setEmail] = useState('');
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { setName(module.name); setEmail(''); rename.reset(); alertEmail.reset(); }, [module.udid]); // eslint-disable-line react-hooks/exhaustive-deps
  const field = 'h-11 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 text-base text-ink outline-none focus:border-heat';
  const btn = 'h-11 shrink-0 rounded-xl bg-card2 px-4 text-sm font-semibold hover:bg-line disabled:opacity-50';

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{t('This controller')}</h2>
      <div className="flex flex-col gap-4 rounded-2xl bg-card p-4">
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) rename.mutate({ udid: module.udid, name: name.trim() }); }}>
          <label htmlFor="ctl-name" className="text-sm font-semibold text-muted">{t('Name')}</label>
          <div className="flex gap-2">
            <input id="ctl-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className={field} />
            <button type="submit" disabled={rename.isPending || !name.trim() || name.trim() === module.name} className={btn}>
              {rename.isPending ? t('Saving…') : rename.isSuccess ? t('Saved') : t('Save')}
            </button>
          </div>
          <ErrorNote error={rename.error} />
        </form>

        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); alertEmail.mutate({ udid: module.udid, email: email.trim() }); }}>
          <label htmlFor="ctl-email" className="text-sm font-semibold text-muted">{t('Alert email')}</label>
          <div className="flex gap-2">
            <input id="ctl-email" type="email" required value={email} placeholder={t('Where eModul sends alarms')} onChange={(e) => setEmail(e.target.value)} className={field} />
            <button type="submit" disabled={alertEmail.isPending || !email.trim()} className={btn}>
              {alertEmail.isPending ? t('Saving…') : alertEmail.isSuccess ? t('Saved') : t('Save')}
            </button>
          </div>
          <ErrorNote error={alertEmail.error} />
        </form>

        <Link to="/controller" className="flex h-12 items-center justify-between rounded-xl bg-card2 px-4 font-medium hover:bg-line">
          <span className="flex items-center gap-2"><Icon name="settings" size={18} /> {t('Controller settings')}</span>
          <span className="text-muted">›</span>
        </Link>
        <Link to="/devices" className="flex h-12 items-center justify-between rounded-xl bg-card2 px-4 font-medium hover:bg-line">
          <span className="flex items-center gap-2"><Icon name="chip" size={18} /> {t('Devices and sensors')}</span>
          <span className="text-muted">›</span>
        </Link>

        <button type="button" onClick={() => setConfirming(true)} className="w-fit rounded-lg px-1 py-1 text-sm text-danger hover:underline">
          {t('Remove this controller from my account')}
        </button>
      </div>
      {confirming ? <RemoveDialog module={module} busy={remove.isPending} error={remove.error}
        onCancel={() => setConfirming(false)} onConfirm={() => remove.mutate(module.udid, { onSuccess: () => setConfirming(false) })} /> : null}
    </section>
  );
}

function RemoveDialog({ module, busy, error, onCancel, onConfirm }: {
  module: Module; busy: boolean; error: unknown; onCancel(): void; onConfirm(): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onCancel} className="m-auto w-[min(92vw,420px)] rounded-3xl border border-line bg-panel p-6 text-ink backdrop:bg-black/60">
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-bold">{t('Remove {name}?', { name: module.name })}</h2>
        <p className="text-sm text-soft">
          {t("It disappears from your eModul account (here and in eModul's own app). The controller keeps working. To add it back you'll need a new registration code from the controller.")}
        </p>
        <ErrorNote error={error} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => ref.current?.close()} className="h-12 rounded-xl bg-card font-medium hover:bg-card2">{t('Cancel')}</button>
          <button type="button" disabled={busy} onClick={onConfirm} className="h-12 rounded-xl bg-[#5a1d17] font-semibold text-danger disabled:opacity-50">
            {busy ? t('Removing…') : t('Remove')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

function AddController({ onDone }: { onDone(): void }) {
  const { register } = useControllerActions();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (register.isSuccess) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-card p-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-[#163328] text-ok"><Icon name="check" size={30} /></span>
        <p className="font-semibold">{t('{name} added', { name: name || t('Controller') })}</p>
        <p className="text-sm text-muted">{t('It can take a minute for its rooms to appear while the controller syncs.')}</p>
        <button type="button" onClick={onDone} className="mt-2 h-11 rounded-xl bg-heat px-6 font-semibold text-on-heat">{t('Done')}</button>
      </div>
    );
  }

  const field = 'h-12 rounded-xl border border-line bg-bg px-3.5 text-base font-normal text-ink outline-none focus:border-heat';
  return (
    <form className="flex flex-col gap-4 rounded-2xl bg-card p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const c = Number(code.trim());
        if (!Number.isInteger(c) || c <= 0) return setError(t('The code should be numbers only.'));
        setError(null);
        register.mutate({ name: name.trim() || t('My controller'), code: c, email, notes });
      }}>
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold">{t('Add a controller')}</h3>
        <button type="button" aria-label={t('Cancel')} onClick={onDone} className="rounded-full p-2 hover:bg-card2"><Icon name="close" /></button>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-soft">
        <li>{t('On the controller open')} <b className="font-semibold text-ink">{t("Fitter's menu › Internet module")}</b> {t('and turn it on.')}</li>
        <li>{t('Choose')} <b className="font-semibold text-ink">{t('Registration')}</b>. {t('A code appears after a few seconds.')}</li>
        <li>{t('The code expires quickly, so enter it right away.')}</li>
      </ol>
      <label className="flex flex-col gap-2 text-sm font-semibold text-muted">{t('Registration code')}
        <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" required className={`${field} font-mono text-2xl tracking-[0.3em]`} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm font-semibold text-muted">{t('Name it')}
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('e.g. Country house')} className={field} />
        </label>
        <label className="flex flex-col gap-2 text-sm font-semibold text-muted">{t('Alert email (optional)')}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </label>
      </div>
      <label className="flex flex-col gap-2 text-sm font-semibold text-muted">{t('Installer notes (optional)')}
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('Name, phone…')} className={field} />
      </label>
      <ErrorNote error={error ?? register.error} />
      <button type="submit" disabled={!code || register.isPending} className="h-12 rounded-xl bg-heat font-semibold text-on-heat disabled:opacity-50">
        {register.isPending ? t('Adding…') : t('Add controller')}
      </button>
    </form>
  );
}
