import { useState } from 'react';
import { fmt, useModuleData, useSelectedModule } from '@/lib/data';
import { navigate, useDocumentTitle } from '@/lib/router';
import { RoomCard } from '@/components/RoomCard';
import { RoomPanel } from '@/components/RoomPanel';
import { ControllerPicker } from '@/components/ControllerPicker';
import { ErrorNote, PageHeader } from '@/components/Shell';
import { t } from '@/lib/i18n';
import { Outside } from '@/components/Climate';

const greeting = () => {
  const h = new Date().getHours();
  return t(h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 18 ? 'Good afternoon' : 'Good evening');
};

/** Rooms grid + devices; on large screens the selected room opens in a side panel. */
export default function Home() {
  const { module } = useSelectedModule();
  const { data, error, isLoading } = useModuleData(module?.udid);
  const zones = data?.zones ?? [];
  const tiles = (data?.tiles ?? []).filter((d) => d.temperature != null || d.working != null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = zones.find((z) => z.id === selectedId) ?? zones[0];
  useDocumentTitle(t('Home'));

  const open = (id: number) => {
    if (window.matchMedia('(min-width: 1024px)').matches) setSelectedId(id);
    else navigate(`/room/${id}`);
  };

  return (
    <main className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 py-6 sm:px-8 sm:py-7">
      <PageHeader eyebrow={greeting()} title={<ControllerPicker />}>
        {/* With one room the outside temperature sits next to the room; otherwise it goes up here. */}
        {zones.length > 1 ? <Outside compact /> : null}
      </PageHeader>
      <ErrorNote error={error} />
      {isLoading ? <p className="text-muted">{t('Loading rooms…')}</p> : null}

      {module && zones.length === 1 ? (
        // One room: show it in full, controls and schedule side by side.
        <section aria-label={t('Room')} className="rounded-3xl border border-[#1F2228] bg-panel p-5 sm:p-6">
          <RoomPanel udid={module.udid} zone={zones[0]} wide />
        </section>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label={t('Rooms')} className="flex min-w-0 flex-[999_1_480px] flex-col gap-6">
            {!isLoading && zones.length === 0 && !error ? (
              <p className="rounded-2xl bg-card p-5 text-muted">{t("This controller doesn't report any rooms.")}</p>
            ) : null}
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
              {zones.map((z) => (
                <RoomCard key={z.id} zone={z} selected={selected?.id === z.id} onClick={() => open(z.id)} />
              ))}
            </div>
          </section>

          {module && selected ? (
            <aside aria-label={t('Selected room')} className="hidden max-w-[440px] min-w-[340px] flex-[1_1_380px] rounded-3xl border border-[#1F2228] bg-panel p-5 lg:block">
              <RoomPanel udid={module.udid} zone={selected} />
            </aside>
          ) : null}
        </div>
      )}

      <Devices tiles={tiles} />
    </main>
  );
}

function Devices({ tiles }: { tiles: { id: number; title: string; temperature?: number; working?: boolean }[] }) {
  if (!tiles.length) return null;
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{t('Devices')}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
        {tiles.map((d) => (
          <div key={d.id} className="flex items-center justify-between gap-3 rounded-[18px] bg-card px-4 py-3">
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] text-muted">{d.title}</span>
              <span className="text-xl font-semibold">{d.temperature != null ? fmt(d.temperature) : d.working ? t('On') : t('Off')}</span>
            </span>
            {d.working != null ? (
              <span className={`size-2.5 shrink-0 rounded-full ${d.working ? 'bg-ok' : 'bg-[#3A3E46]'}`} title={d.working ? t('Working') : t('Idle')} />
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
