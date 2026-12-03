import { useState } from 'react';
import { fmt, useModuleData, useSelectedModule } from '@/lib/data';
import { navigate, useDocumentTitle } from '@/lib/router';
import { RoomCard } from '@/components/RoomCard';
import { RoomPanel } from '@/components/RoomPanel';
import { ControllerPicker } from '@/components/ControllerPicker';
import { ErrorNote, PageHeader } from '@/components/Shell';

const greeting = () => {
  const h = new Date().getHours();
  return h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 18 ? 'Good afternoon' : 'Good evening';
};

/** Rooms grid + devices; on large screens the selected room opens in a side panel. */
export default function Home() {
  const { module } = useSelectedModule();
  const { data, error, isLoading } = useModuleData(module?.udid);
  const zones = data?.zones ?? [];
  const tiles = (data?.tiles ?? []).filter((t) => t.temperature != null || t.working != null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = zones.find((z) => z.id === selectedId) ?? zones[0];
  useDocumentTitle('Home');

  const open = (id: number) => {
    if (window.matchMedia('(min-width: 1024px)').matches) setSelectedId(id);
    else navigate(`/room/${id}`);
  };

  return (
    <main className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 py-6 sm:px-8 sm:py-7">
      <PageHeader eyebrow={greeting()} title={<ControllerPicker />} />
      <ErrorNote error={error} />
      {isLoading ? <p className="text-muted">Loading rooms…</p> : null}

      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Rooms" className="flex min-w-0 flex-[999_1_480px] flex-col gap-6">
          {!isLoading && zones.length === 0 && !error ? (
            <p className="rounded-2xl bg-card p-5 text-muted">This controller doesn't report any rooms.</p>
          ) : null}
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
            {zones.map((z) => (
              <RoomCard key={z.id} zone={z} selected={selected?.id === z.id} onClick={() => open(z.id)} />
            ))}
          </div>

          {tiles.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">Devices</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
                {tiles.map((t) => (
                  <div key={t.id} className="flex flex-col gap-1.5 rounded-[18px] bg-card p-4">
                    <span className="text-[13px] text-muted">{t.title}</span>
                    <span className="text-2xl font-semibold">
                      {t.temperature != null ? fmt(t.temperature) : t.working ? 'On' : 'Off'}
                    </span>
                    {t.working != null && t.temperature != null ? (
                      <span className={`text-xs ${t.working ? 'text-ok' : 'text-muted'}`}>{t.working ? 'Working' : 'Idle'}</span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {module && selected ? (
          <aside aria-label="Selected room" className="hidden max-w-[420px] min-w-[320px] flex-[1_1_340px] rounded-3xl border border-[#1F2228] bg-panel p-5 lg:block">
            <RoomPanel udid={module.udid} zone={selected} />
          </aside>
        ) : null}
      </div>
    </main>
  );
}
