import type { Json, Module, ZoneElementRaw } from '@/api/types';
import { fmt, useModuleData, useSelectedModule, useTranslations } from '@/lib/data';
import { useDocumentTitle } from '@/lib/router';
import { Icon } from '@/components/Icon';
import { ControllerPicker } from '@/components/ControllerPicker';
import { ErrorNote, PageHeader } from '@/components/Shell';

const TYPE_NAMES: Record<string, string> = {
  zones_controller: 'Zone controller', zones_system_controller: 'Zone system controller', pellet: 'Pellet boiler controller',
  coal: 'Coal boiler controller', solar: 'Solar controller', heat_pump: 'Heat pump controller', recuperator: 'Recuperator',
  fireplace: 'Fireplace controller', installation: 'Installation controller', gas_boiler: 'Gas boiler controller',
  climaconvector: 'Climate convector',
};

type Params = Record<string, Json>;
const num = (v: Json | undefined) => (typeof v === 'number' ? v : undefined);
const str = (v: Json | undefined) => (typeof v === 'string' ? v : undefined);

/** Signal strength as 4 bars plus the percentage. eModul sends -1/-2 or null when there's no radio. */
function Signal({ value }: { value?: number | null }) {
  if (value == null || value < 0) return null;
  const bars = value >= 75 ? 4 : value >= 50 ? 3 : value >= 25 ? 2 : 1;
  return (
    <span className={`flex items-center gap-1.5 ${value < 30 ? 'text-warn' : 'text-soft'}`} title={`Signal ${value}%`}>
      <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>
        {[1, 2, 3, 4].map((b) => <span key={b} className={`w-[3px] rounded-sm ${b <= bars ? 'bg-current' : 'bg-[#3A3E46]'}`} style={{ height: `${b * 25}%` }} />)}
      </span>
      <span className="text-xs tabular-nums">{value}%</span>
    </span>
  );
}

function Battery({ value }: { value?: number | null }) {
  if (value == null || value < 0) return null;
  return (
    <span className={`flex items-center gap-1 text-xs tabular-nums ${value < 20 ? 'text-danger' : value < 40 ? 'text-warn' : 'text-soft'}`} title={`Battery ${value}%`}>
      <Icon name="battery" size={16} /> {value}%
    </span>
  );
}

function Row({ name, detail, children }: { name: string; detail?: string; children?: React.ReactNode }) {
  return (
    <li className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5">
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{name}</span>
        {detail ? <span className="text-xs text-muted">{detail}</span> : null}
      </span>
      <span className="flex shrink-0 items-center gap-3">{children}</span>
    </li>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{title}</h2>
      <ul className="divide-y divide-line rounded-2xl bg-card">{children}</ul>
      {note ? <p className="text-xs text-muted">{note}</p> : null}
    </section>
  );
}

const ago = (iso?: string) => {
  if (!iso) return undefined;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return undefined;
  const min = Math.round((Date.now() - t) / 60000);
  if (min < 2) return 'just now';
  if (min < 90) return `${min} min ago`;
  if (min < 48 * 60) return `${Math.round(min / 60)} h ago`;
  return new Date(t).toLocaleDateString();
};

/** All hardware eModul knows about for the selected controller. */
export default function Devices() {
  const { module } = useSelectedModule();
  const { data, error, isLoading } = useModuleData(module?.udid);
  const { data: tr = {} } = useTranslations();
  useDocumentTitle('Devices');
  const raw = data?.raw;
  const tiles = (raw?.tiles ?? []).filter((t) => t.visibility !== false);
  const label = (p: Params, fallback: string) => (num(p.txtId) ? tr[String(p.txtId)] : undefined) ?? str(p.description) ?? fallback;
  const versionTile = tiles.find((t) => t.type === 50)?.params;
  const clock = tiles.find((t) => t.type === 41)?.params;
  const zones = (raw?.zones?.elements ?? []).filter((e) => e.zone && e.zone.visibility !== false && e.zone.zoneState !== 'zoneUnregistered');

  // Hardware tiles: sensors (1), relays (11), pumps (21), valves (24) and anything else that reports a state.
  const hardware = tiles.filter((t) => ![40, 41, 50, 61].includes(t.type ?? -1) && t.params);

  return (
    <main className="mx-auto flex max-w-[900px] flex-col gap-6 px-5 py-6 sm:px-8 sm:py-7">
      <PageHeader eyebrow="Devices" title={<ControllerPicker />} />
      <ErrorNote error={error} />
      {isLoading ? <p className="text-muted">Loading devices…</p> : null}

      {module ? <ControllerCard module={module} version={versionTile} clock={clock} /> : null}

      {zones.length ? (
        <Section title="Rooms and their sensors" note="Battery and signal are shown for wireless devices.">
          {zones.flatMap((e) => roomRows(e))}
        </Section>
      ) : null}

      {hardware.length ? (
        <Section title="Connected hardware">
          {hardware.map((t) => {
            const p = t.params ?? {};
            const name = label(p, `Device ${t.id}`);
            const kind = t.type === 1 ? 'Temperature sensor' : t.type === 11 ? 'Relay' : t.type === 21 ? 'Pump' : t.type === 24 ? 'Valve' : str(p.description);
            const value = num(p.value) ?? num(p.currentTemp);
            return (
              <Row key={t.id} name={name} detail={kind && kind !== name ? kind : undefined}>
                <Battery value={num(p.batteryLevel)} />
                <Signal value={num(p.signalStrength)} />
                {t.type === 24 && num(p.openingPercentage) != null ? <span className="text-xs text-soft">{num(p.openingPercentage)}% open</span> : null}
                {value != null ? <span className="font-semibold tabular-nums">{fmt(value / 10)}</span> : null}
                {typeof p.workingStatus === 'boolean' && value == null ? (
                  <span className={`flex items-center gap-1.5 text-sm ${p.workingStatus ? 'text-ok' : 'text-muted'}`}>
                    <span className={`size-2 rounded-full ${p.workingStatus ? 'bg-ok' : 'bg-[#3A3E46]'}`} />{p.workingStatus ? 'On' : 'Off'}
                  </span>
                ) : null}
              </Row>
            );
          })}
        </Section>
      ) : null}

      {data?.units.length ? (
        <Section title="Extra units" note="M is the main controller; S1–S5 are add-on units connected to it.">
          {data.units.map((u) => (
            <Row key={u.id} name={u.name} detail={u.version ? `Software ${u.version}` : undefined}>
              <span className={`rounded-lg px-1.5 py-0.5 text-xs font-bold ${u.role === 'M' ? 'bg-heat-bg text-heat' : 'bg-[#23262C] text-soft'}`}>{u.role}</span>
              <Signal value={u.signal} />
            </Row>
          ))}
        </Section>
      ) : null}

      {!isLoading && !zones.length && !hardware.length && !error ? (
        <p className="rounded-2xl bg-card p-5 text-muted">This controller doesn't report any devices.</p>
      ) : null}
    </main>
  );
}

function roomRows(e: ZoneElementRaw) {
  const z = e.zone!;
  const room = e.description?.name || `Zone ${z.id}`;
  const rows = [
    <Row key={`z${z.id}`} name={room} detail={['Room sensor', ago(z.time) ? `reported ${ago(z.time)}` : ''].filter(Boolean).join(' · ')}>
      <Battery value={z.batteryLevel} />
      <Signal value={z.signalStrength} />
      {z.currentTemperature != null ? <span className="font-semibold tabular-nums">{fmt(z.currentTemperature / 10)}</span> : null}
    </Row>,
  ];
  for (const a of e.actuators ?? []) {
    rows.push(
      <Row key={`a${a.id}`} name={`${room} · valve head ${a.index ?? ''}`.trim()} detail={a.errorCode ? `Error ${a.errorCode}` : 'Actuator'}>
        <Battery value={a.batteryLevel} />
        <Signal value={a.signalStrength} />
      </Row>,
    );
  }
  for (const w of e.windowsSensors ?? []) {
    rows.push(
      <Row key={`w${w.id}`} name={`${room} · window sensor ${w.index ?? ''}`.trim()} detail={w.state === 'open' ? 'Open' : 'Window sensor'}>
        <Battery value={w.batteryLevel} />
        <Signal value={w.signalStrength} />
      </Row>,
    );
  }
  for (const c of e.additionalContacts ?? []) {
    rows.push(
      <Row key={`c${c.id}`} name={`${room} · extra contact ${c.index ?? ''}`.trim()} detail="Additional contact">
        <Battery value={c.batteryLevel} />
        <Signal value={c.signalStrength} />
      </Row>,
    );
  }
  return rows;
}

function ControllerCard({ module, version, clock }: { module: Module; version?: Params; clock?: Params }) {
  const online = module.controllerStatus === 'active' && module.moduleStatus === 'active';
  const model = str(version?.controllerName)?.trim() ?? '';
  const pad = (n?: number) => String(n ?? 0).padStart(2, '0');
  const facts: [string, string | undefined][] = [
    ['Model', model || module.version],
    ['Type', TYPE_NAMES[module.type ?? ''] ?? module.type?.replace(/_/g, ' ')],
    ['Software', str(version?.version) ?? module.version?.match(/v\.([\d.]+)/)?.[1]],
    ['Controller clock', clock ? `${pad(num(clock.day))}.${pad(num(clock.month))}.${num(clock.year)} ${pad(num(clock.hours))}:${pad(num(clock.minutes))}` : undefined],
    ['Time zone', module.gmtTime != null ? `GMT${Number(module.gmtTime) >= 0 ? '+' : ''}${module.gmtTime}` : undefined],
    ['Location', [module.zipCode, module.country].filter(Boolean).join(', ') || undefined],
    ['Alert email', module.email || undefined],
    ['Module ID', module.udid],
  ];
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-[#1F2228] bg-panel p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-heat-bg text-heat"><Icon name="chip" size={22} /></span>
          <span className="flex flex-col">
            <span className="text-lg font-semibold">{module.name}</span>
            <span className="text-xs text-muted">{TYPE_NAMES[module.type ?? ''] ?? 'Controller'}</span>
          </span>
        </span>
        <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${online ? 'bg-[#163328] text-ok' : 'bg-[#3a1d17] text-danger'}`}>
          <span className={`size-2 rounded-full ${online ? 'bg-ok' : 'bg-danger'}`} />{online ? 'Online' : 'Offline'}
        </span>
      </div>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {facts.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className={`break-all ${k === 'Module ID' ? 'font-mono text-xs text-soft' : ''}`}>{v}</dd>
          </div>
        ))}
      </dl>
      {clock ? <p className="text-xs text-muted">If the controller clock is wrong, schedules run at the wrong times. Set it on the controller.</p> : null}
    </section>
  );
}
