import { t } from '@/lib/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MenuItem, MenuType } from '@/api/types';
import { useMenu, useSelectedModule, useSetMenu, useTranslations } from '@/lib/data';
import { Link, useDocumentTitle } from '@/lib/router';
import { Icon } from '@/components/Icon';
import { ErrorNote, PageHeader } from '@/components/Shell';

const MENUS: { type: MenuType; label: string; crumb: string; note?: string }[] = [
  { type: 'MU', label: 'User', crumb: 'User menu' },
  { type: 'MI', label: 'Installer', crumb: 'Installer menu', note: 'Installer settings change how your heating system works. Only change them if you know what they do.' },
  { type: 'MS', label: 'Service', crumb: 'Service menu', note: 'Service settings are meant for service technicians.' },
  { type: 'MP', label: 'Manufacturer', crumb: 'Manufacturer menu', note: 'Manufacturer settings are meant for TECH service only.' },
];

const num = (v: unknown, d = 0) => (typeof v === 'number' ? v : d);

/**
 * How a raw number is shown. Types 1-5 use params.format (1 plain, 2 ÷10, 3 seconds as min:sec,
 * 4 minutes as h:min, 5 time of day). Type 106 uses eModul's general value types (see API docs).
 */
function valueShape(item: MenuItem): { div: number; kind: 'number' | 'mmss' | 'hhmm' } {
  const f = num(item.params.format, 1);
  if (item.type === 106) {
    const div = ({ 4: 10, 5: 100, 7: 10, 21: 10, 22: 10, 23: 10, 26: 10, 30: 100, 36: 100, 40: 1000 } as Record<number, number>)[f] ?? 1;
    return { div, kind: f === 13 ? 'hhmm' : 'number' };
  }
  if (f === 2) return { div: 10, kind: 'number' };
  if (f === 3) return { div: 1, kind: 'mmss' };
  if (f === 4 || f === 5) return { div: 1, kind: 'hhmm' };
  return { div: 1, kind: 'number' };
}

const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
function showValue(item: MenuItem, raw: number, unit: string) {
  const { div, kind } = valueShape(item);
  if (kind === 'mmss') return `${two(raw / 60)}:${two(raw % 60)}`;
  if (kind === 'hhmm') return `${two(raw / 60)}:${two(raw % 60)}`;
  const v = raw / div;
  return `${div > 1 ? v.toFixed(Math.log10(div)) : v}${unit ? ` ${unit}` : ''}`;
}

const EDITABLE = new Set([1, 2, 3, 4, 5, 7, 10, 11, 20, 106, 111, 112]);

/** Controller settings, as the controller itself describes them (eModul "menus"). */
export default function Controller() {
  const { module } = useSelectedModule();
  const [type, setType] = useState<MenuType>('MU');
  const [path, setPath] = useState<number[]>([]);
  const { data: tr = {} } = useTranslations();
  const menus = { MU: useMenu(module?.udid, 'MU'), MI: useMenu(module?.udid, 'MI'), MS: useMenu(module?.udid, 'MS'), MP: useMenu(module?.udid, 'MP') };
  const available = MENUS.filter((m) => (menus[m.type].data?.length ?? 0) > 1);
  const current = menus[type];
  useDocumentTitle(t('Controller settings'));

  // Start on the first menu this controller actually has.
  useEffect(() => {
    if (available.length && !available.some((m) => m.type === type)) { setType(available[0].type); setPath([]); }
  }, [available, type]);

  const items = current.data ?? [];
  const label = (id: number) => tr[String(id)] ?? `#${id}`;
  const folderId = path[path.length - 1] ?? 0;
  const children = useMemo(
    () => items.filter((e) => e.parentId === folderId && !(e.id === 0 && e.parentId === 0)),
    [items, folderId],
  );
  const byId = useMemo(() => new Map(items.map((e) => [e.id, e])), [items]);
  const loading = Object.values(menus).some((m) => m.isLoading);
  const error = Object.values(menus).find((m) => m.error)?.error;

  return (
    <main className="mx-auto flex max-w-[900px] flex-col gap-5 px-5 py-6 sm:px-8 sm:py-7">
      <Link to="/settings" className="flex w-fit items-center gap-1 rounded-lg py-1 pr-3 text-heat"><Icon name="chevronLeft" /> {t('Settings')}</Link>
      <PageHeader eyebrow={module?.name} title={t('Controller settings')} />
      <ErrorNote error={error} />
      {loading ? <p className="text-muted">{t("Loading the controller's menus…")}</p> : null}
      {!loading && !available.length && !error ? (
        <p className="rounded-2xl bg-card p-5 text-muted">{t("This controller doesn't offer any settings through eModul.")}</p>
      ) : null}

      {available.length ? (
        <>
          <div role="tablist" aria-label={t('Menu')} className="flex w-fit flex-wrap gap-1 rounded-2xl bg-card p-1">
            {available.map((m) => (
              <button key={m.type} role="tab" type="button" aria-selected={type === m.type} onClick={() => { setType(m.type); setPath([]); }}
                className={`h-9 rounded-xl px-4 text-sm font-semibold transition ${type === m.type ? 'bg-heat text-on-heat' : 'text-soft hover:text-ink'}`}>
                {t(m.label)}
              </button>
            ))}
          </div>
          {MENUS.find((m) => m.type === type)?.note ? (
            <p className="flex items-start gap-2 rounded-2xl bg-[#2a2210] p-3 text-sm text-warn">
              <Icon name="alert" size={18} className="mt-0.5 shrink-0" />{t(MENUS.find((m) => m.type === type)?.note ?? '')}
            </p>
          ) : null}

          <nav aria-label={t('Folder')} className="flex flex-wrap items-center gap-1 text-sm">
            <button type="button" onClick={() => setPath([])} className={`rounded-lg px-2 py-1 ${path.length ? 'text-heat hover:bg-card' : 'font-semibold'}`}>
              {t(MENUS.find((m) => m.type === type)?.crumb ?? '')}
            </button>
            {path.map((id, i) => (
              <span key={id} className="flex items-center gap-1">
                <span className="text-muted">›</span>
                <button type="button" onClick={() => setPath(path.slice(0, i + 1))}
                  className={`rounded-lg px-2 py-1 ${i < path.length - 1 ? 'text-heat hover:bg-card' : 'font-semibold'}`}>
                  {label(byId.get(id)?.txtId ?? 0)}
                </button>
              </span>
            ))}
          </nav>

          <ul className="divide-y divide-line rounded-2xl bg-card">
            {children.map((item) => (
              <li key={`${item.type}-${item.id}`}>
                {item.type === 0 ? (
                  <button type="button" onClick={() => setPath([...path, item.id])} disabled={!item.access}
                    className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-card2 disabled:opacity-50">
                    <span className="font-medium">{label(item.txtId)}</span>
                    {item.access ? <span className="text-muted">›</span> : <span className="text-xs text-muted">{t('Locked')}</span>}
                  </button>
                ) : (
                  <MenuRow udid={module?.udid} menuType={type} item={item} label={label} />
                )}
              </li>
            ))}
            {!children.length && !loading ? <li className="p-4 text-muted">{t('Nothing here.')}</li> : null}
          </ul>
          <p className="text-xs text-muted">{t('Changes go to the controller through eModul and can take a few seconds to show.')}</p>
        </>
      ) : null}
    </main>
  );
}

function MenuRow({ udid, menuType, item, label }: {
  udid?: string; menuType: MenuType; item: MenuItem; label(id: number): string;
}) {
  const [open, setOpen] = useState(false);
  const p = item.params;
  const unit = num(p.txtId) ? label(num(p.txtId)) : '';
  const editable = item.access && EDITABLE.has(item.type);
  const changing = item.duringChange === 't';

  let value = '';
  if ([1, 2, 3, 4, 5, 106].includes(item.type)) value = showValue(item, num(p.value), unit);
  else if (item.type === 10) value = num(p.value) ? t('On') : t('Off');
  else if ([11, 111, 112].includes(item.type)) {
    const opt = (p.options as { txtId: number; value: number }[] | undefined)?.find((o) => o.value === p.value);
    value = opt ? label(opt.txtId) : String(p.value ?? '');
  } else if (item.type === 7) value = `${num(p.remoteReset)}° · ${num(p.timeValue)} min`;
  else if (item.type === 20) value = '';
  else value = t('Change on the controller');

  return (
    <>
      <button type="button" disabled={!editable} onClick={() => setOpen(true)}
        className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left enabled:hover:bg-card2">
        <span className="flex flex-col">
          <span className="font-medium">{label(item.txtId)}</span>
          {!item.access ? <span className="text-xs text-muted">{t('Locked on the controller')}</span> : null}
        </span>
        <span className={`shrink-0 text-right text-sm ${editable ? 'text-heat' : 'text-muted'}`}>
          {changing ? t('Updating…') : item.type === 20 ? (editable ? t('Run') : '') : value}
        </span>
      </button>
      {open && udid ? <EditDialog udid={udid} menuType={menuType} item={item} label={label} unit={unit} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function EditDialog({ udid, menuType, item, label, unit, onClose }: {
  udid: string; menuType: MenuType; item: MenuItem; label(id: number): string; unit: string; onClose(): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const set = useSetMenu(udid, menuType);
  const p = item.params;
  const shape = valueShape(item);
  const [val, setVal] = useState(num(p.value) / shape.div);
  const [temp, setTemp] = useState(num(p.remoteReset));
  const [time, setTime] = useState(num(p.timeValue));
  useEffect(() => { ref.current?.showModal(); }, []);
  const send = (body: Record<string, number>) => set.mutate({ id: item.id, body }, { onSuccess: () => ref.current?.close() });
  const field = 'h-12 w-full rounded-xl border border-line bg-card px-3.5 text-lg text-ink outline-none focus:border-heat';
  const options = (p.options as { txtId: number; value: number }[] | undefined) ?? [];

  let body: React.ReactNode = null;
  if ([1, 2, 3, 4, 5, 106].includes(item.type)) {
    const min = num(p.min) / shape.div, max = num(p.max) / shape.div;
    const step = item.type === 106 ? Math.max(1, num(p.jump, 1)) / shape.div : 1 / shape.div;
    const raw = Math.round(val * shape.div);
    const bad = Number.isNaN(val) || val < min || val > max;
    body = (
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (!bad) send({ value: raw }); }}>
        <label className="flex flex-col gap-2 text-sm text-muted">
          {t('Value')}{shape.kind === 'mmss' ? ` (${t('seconds')})` : shape.kind === 'hhmm' ? ` (${t('minutes')})` : unit ? ` (${unit})` : ''}
          <input type="number" value={val} min={min} max={max} step={step} onChange={(e) => setVal(Number(e.target.value))} className={field} autoFocus />
        </label>
        <p className="text-xs text-muted">
          {t('Allowed')} {min}–{max}{shape.kind === 'number' && unit ? ` ${unit}` : ''}
          {p.default != null ? ` · ${t('default')} ${num(p.default) / shape.div}` : ''}
          {shape.kind !== 'number' ? ` · ${t('shown as')} ${showValue(item, raw, unit)}` : ''}
        </p>
        <button type="submit" disabled={bad || set.isPending} className="h-12 rounded-xl bg-heat font-semibold text-on-heat disabled:opacity-50">
          {set.isPending ? t('Saving…') : t('Save')}
        </button>
      </form>
    );
  } else if (item.type === 10) {
    const on = num(p.value) === 1;
    body = (
      <button type="button" disabled={set.isPending} onClick={() => send({ value: on ? 0 : 1 })}
        className="h-12 rounded-xl bg-heat font-semibold text-on-heat disabled:opacity-50">
        {set.isPending ? t('Saving…') : on ? t('Turn off') : t('Turn on')}
      </button>
    );
  } else if ([11, 111, 112].includes(item.type)) {
    body = (
      <div className="flex flex-col gap-2">
        {options.map((o) => (
          <button key={o.value} type="button" disabled={set.isPending} onClick={() => send({ value: o.value })}
            className={`flex h-12 items-center justify-between rounded-xl px-4 text-left ${o.value === p.value ? 'bg-heat-sel text-heat' : 'bg-card hover:bg-card2'}`}>
            {label(o.txtId)}{o.value === p.value ? <Icon name="check" size={18} /> : null}
          </button>
        ))}
      </div>
    );
  } else if (item.type === 7) {
    body = (
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); send({ temp, time }); }}>
        <label className="flex flex-col gap-2 text-sm text-muted">{t('Temperature')} ({num(p.min)}–{num(p.max)})
          <input type="number" value={temp} min={num(p.min)} max={num(p.max)} onChange={(e) => setTemp(Number(e.target.value))} className={field} />
        </label>
        <label className="flex flex-col gap-2 text-sm text-muted">{t('Time')} ({num(p.timeMin)}–{num(p.timeMax)})
          <input type="number" value={time} min={num(p.timeMin)} max={num(p.timeMax)} onChange={(e) => setTime(Number(e.target.value))} className={field} />
        </label>
        <button type="submit" disabled={set.isPending} className="h-12 rounded-xl bg-heat font-semibold text-on-heat disabled:opacity-50">{t('Save')}</button>
      </form>
    );
  } else if (item.type === 20) {
    // Dialogs: 0 = OK (sends 2), 1 = Yes/No (1/0), 2 = info with Cancel (3).
    const kind = num(p.type, 1);
    body = (
      <div className="flex flex-col gap-3">
        {num(p.txtId) ? <p className="text-soft">{label(num(p.txtId))}</p> : null}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => ref.current?.close()} className="h-12 rounded-xl bg-card font-medium hover:bg-card2">
            {kind === 1 ? t('No') : t('Close')}
          </button>
          <button type="button" disabled={set.isPending} onClick={() => send({ value: kind === 0 ? 2 : kind === 2 ? 3 : 1 })}
            className="h-12 rounded-xl bg-heat font-semibold text-on-heat disabled:opacity-50">
            {set.isPending ? t('Sending…') : kind === 1 ? t('Yes') : kind === 2 ? t('Cancel it') : 'OK'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <dialog ref={ref} onClose={onClose}
      className="m-auto w-[min(92vw,440px)] rounded-3xl border border-line bg-panel p-6 text-ink backdrop:bg-black/60">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{label(item.txtId)}</h2>
          <button type="button" aria-label={t('Close')} onClick={() => ref.current?.close()} className="rounded-full p-2 hover:bg-card"><Icon name="close" /></button>
        </div>
        {body}
        <ErrorNote error={set.error} />
      </div>
    </dialog>
  );
}
