import { useState } from 'react';
import { useControllerActions, useModuleData, useSelectedModule } from '@/lib/data';
import { useSession } from '@/lib/session';
import { useDocumentTitle } from '@/lib/router';
import { Icon } from '@/components/Icon';
import { ErrorNote, PageHeader } from '@/components/Shell';

export default function Settings() {
  const { session, signOut } = useSession();
  const { module, modules, select } = useSelectedModule();
  const { data } = useModuleData(module?.udid);
  const { makeDefault, forceSync } = useControllerActions();
  const [adding, setAdding] = useState(false);
  useDocumentTitle('Settings');

  return (
    <main className="mx-auto flex max-w-[900px] flex-col gap-6 px-5 py-6 sm:px-8 sm:py-7">
      <PageHeader title="Settings" />

      <section className="flex flex-col gap-3">
        <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">Controllers</h2>
        <ul className="flex flex-col gap-2">
          {modules.map((m) => {
            const current = m.udid === module?.udid;
            return (
              <li key={m.udid} className={`flex items-center gap-2 rounded-2xl border-2 py-2 pr-2 pl-4 ${current ? 'border-heat bg-heat-sel' : 'border-transparent bg-card'}`}>
                <button type="button" onClick={() => select(m.udid)} aria-pressed={current} className="flex min-h-11 flex-1 flex-col items-start justify-center text-left">
                  <span className="font-semibold">{m.name}</span>
                  <span className="text-xs text-muted">{m.type?.replace(/_/g, ' ')}{current ? ' · showing now' : ''}</span>
                </button>
                <button type="button" onClick={() => makeDefault.mutate(m.udid)} disabled={makeDefault.isPending}
                  aria-label={m.default ? `${m.name} is the default controller` : `Make ${m.name} the default`}
                  className={`flex size-11 items-center justify-center rounded-xl hover:bg-card2 ${m.default ? 'text-warn' : 'text-muted'}`}>
                  <Icon name="star" filled={!!m.default} />
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted">★ The default controller opens first.</p>
        <ErrorNote error={makeDefault.error} />
        {adding ? <AddController onDone={() => setAdding(false)} /> : (
          <button type="button" onClick={() => setAdding(true)}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line text-soft hover:border-heat hover:text-heat">
            <Icon name="plus" /> Add a controller
          </button>
        )}
      </section>

      {data && data.units.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">System devices</h2>
          <ul className="divide-y divide-line rounded-2xl bg-card px-4">
            {data.units.map((u) => (
              <li key={u.id} className="flex items-center gap-3 py-3">
                <span className={`min-w-9 rounded-lg px-1.5 py-1 text-center text-xs font-bold ${u.role === 'M' ? 'bg-heat-bg text-heat' : 'bg-[#23262C] text-soft'}`}>{u.role}</span>
                <span className="flex flex-1 flex-col">
                  <span className="font-semibold">{u.name}</span>
                  {u.version ? <span className="text-xs text-muted">Software {u.version}</span> : null}
                </span>
                {u.signal != null ? <span className={`text-sm ${u.signal < 30 ? 'text-warn' : 'text-ok'}`}>{u.signal}%</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">Data</h2>
        <button type="button" disabled={!module || forceSync.isPending} onClick={() => module && forceSync.mutate(module.udid)}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-card font-medium hover:bg-card2 disabled:opacity-50">
          <Icon name="refresh" size={18} /> {forceSync.isPending ? 'Requesting…' : 'Refresh from controller'}
        </button>
        <p className="text-xs text-muted">
          {forceSync.isSuccess ? 'Requested. New data arrives within a minute.' : 'Asks the controller to send fresh data. Allowed once every 15 minutes.'}
        </p>
        <ErrorNote error={forceSync.error} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">Account</h2>
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4">
          <span className="flex flex-col"><span className="font-semibold">{session?.username}</span><span className="text-xs text-muted">eModul account</span></span>
          <button type="button" onClick={signOut} className="flex items-center gap-2 rounded-xl px-3 py-2 text-danger hover:bg-card2">
            <Icon name="logout" size={18} /> Sign out
          </button>
        </div>
      </section>
    </main>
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
        <p className="font-semibold">{name || 'Controller'} added</p>
        <p className="text-sm text-muted">It can take a minute for its rooms to appear while the controller syncs.</p>
        <button type="button" onClick={onDone} className="mt-2 h-11 rounded-xl bg-heat px-6 font-semibold text-on-heat">Done</button>
      </div>
    );
  }

  const field = 'h-12 rounded-xl border border-line bg-bg px-3.5 text-base font-normal text-ink outline-none focus:border-heat';
  return (
    <form className="flex flex-col gap-4 rounded-2xl bg-card p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const c = Number(code.trim());
        if (!Number.isInteger(c) || c <= 0) return setError('The code should be numbers only.');
        setError(null);
        register.mutate({ name: name.trim() || 'My controller', code: c, email, notes });
      }}>
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold">Add a controller</h3>
        <button type="button" aria-label="Cancel" onClick={onDone} className="rounded-full p-2 hover:bg-card2"><Icon name="close" /></button>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-soft">
        <li>On the controller open <b className="font-semibold text-ink">Fitter's menu › Internet module</b> and turn it on.</li>
        <li>Choose <b className="font-semibold text-ink">Registration</b>. A code appears after a few seconds.</li>
        <li>The code expires quickly, so enter it right away.</li>
      </ol>
      <label className="flex flex-col gap-2 text-sm font-semibold text-muted">Registration code
        <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" required className={`${field} font-mono text-2xl tracking-[0.3em]`} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm font-semibold text-muted">Name it
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Country house" className={field} />
        </label>
        <label className="flex flex-col gap-2 text-sm font-semibold text-muted">Alert email (optional)
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </label>
      </div>
      <label className="flex flex-col gap-2 text-sm font-semibold text-muted">Installer notes (optional)
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Name, phone…" className={field} />
      </label>
      <ErrorNote error={error ?? register.error} />
      <button type="submit" disabled={!code || register.isPending} className="h-12 rounded-xl bg-heat font-semibold text-on-heat disabled:opacity-50">
        {register.isPending ? 'Adding…' : 'Add controller'}
      </button>
    </form>
  );
}
