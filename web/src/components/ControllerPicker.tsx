import { t } from '@/lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { useSelectedModule } from '@/lib/data';
import { Icon } from './Icon';

/** The controller name as a menu button, for switching between controllers. */
export function ControllerPicker() {
  const { module, modules, select } = useSelectedModule();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  if (modules.length <= 1) return <>{module?.name ?? t('My Home')}</>;

  return (
    <div ref={ref} className="relative inline-block">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg text-left hover:text-heat-soft">
        {module?.name}
        <Icon name="chevronDown" size={20} className="text-muted" />
      </button>
      {open ? (
        <div role="menu" className="absolute top-full left-0 z-30 mt-2 w-72 rounded-2xl border border-line bg-panel p-2 text-base font-normal tracking-normal shadow-2xl">
          {modules.map((m) => (
            <button key={m.udid} role="menuitemradio" aria-checked={m.udid === module?.udid} type="button"
              onClick={() => { select(m.udid); setOpen(false); }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-card
                ${m.udid === module?.udid ? 'text-heat' : ''}`}>
              <span className="flex flex-col">
                <span className="font-semibold">{m.name}</span>
                <span className="text-xs text-muted">{m.type?.replace(/_/g, ' ')}</span>
              </span>
              {m.udid === module?.udid ? <Icon name="check" size={18} /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
