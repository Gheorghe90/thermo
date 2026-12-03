import { useModuleData, useSelectedModule } from '@/lib/data';
import { Link, useDocumentTitle } from '@/lib/router';
import { RoomPanel } from '@/components/RoomPanel';
import { Icon } from '@/components/Icon';
import { t } from '@/lib/i18n';

/** Full-page room view for phones (large screens use the side panel on Home). */
export default function Room({ id }: { id: string }) {
  const { module } = useSelectedModule();
  const { data, isLoading } = useModuleData(module?.udid);
  const zone = data?.zones.find((z) => String(z.id) === id);
  useDocumentTitle(zone?.name ?? t('Room'));

  return (
    <main className="mx-auto flex max-w-[520px] flex-col gap-4 px-5 py-6">
      <Link to="/" className="flex w-fit items-center gap-1 rounded-lg py-2 pr-3 text-heat">
        <Icon name="chevronLeft" /> {t('Rooms')}
      </Link>
      {isLoading ? <p className="text-muted">{t('Loading…')}</p> : null}
      {!isLoading && !zone ? <p className="text-muted">{t("This room wasn't found.")}</p> : null}
      {module && zone ? <RoomPanel udid={module.udid} zone={zone} /> : null}
    </main>
  );
}
