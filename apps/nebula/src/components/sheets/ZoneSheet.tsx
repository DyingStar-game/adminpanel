import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useRemoveZone, useZones } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { formatDistance } from '@/lib/format';
import { useZoneSpots } from '~/hooks/useZoneSpots';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { useView } from '~/stores/view';
import { ConfirmButton } from '../ConfirmButton';
import { Sheet } from './Sheet';

/** A zone of the laws: where it is, how wide, and moving it when someone drew it. */
export function ZoneSheet({ id, world, body }: { id: string; world: World; body: Body }) {
  const { t } = useTranslation();
  const { n, locale } = useNebulaText();
  const text = useLawText();
  const { goTo, select, openDesk, draw } = useView.getState();
  const zone = useZones().data?.items.find((z) => z.id === id);
  const spot = useZoneSpots(world, body.radius).find((z) => z.id === id);
  const remove = useRemoveZone();
  if (!zone) return null;
  return (
    <Sheet
      kind={n('kinds.zone')}
      title={text.zoneName(zone)}
      sentence={n(zone.drawn ? 'zone.drawnBy' : 'zone.madeByGame', {
        power: text.authorityName(zone.ownerId),
      })}
      figures={[{ value: formatDistance(zone.radiusM, locale), label: n('zone.radius') }]}
      actions={
        <>
          <Button
            size="sm"
            variant="outline"
            onClick={() => goTo({ kind: 'village', id: zone.placeId })}
          >
            {text.placeName(zone.placeId)}
          </Button>
          {zone.drawn && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                openDesk('zones');
                draw({ id, name: zone.name, at: spot?.at ?? null, radiusM: zone.radiusM });
              }}
            >
              {n('zone.move')}
            </Button>
          )}
        </>
      }
    >
      {zone.drawn && (
        <ConfirmButton
          label={t('laws.zones.remove')}
          effect={n('zone.removeEffect')}
          confirm={t('laws.zones.remove')}
          cancel={n('desk.back')}
          pending={remove.isPending}
          onConfirm={() => remove.mutate(id, { onSuccess: () => select(null) })}
        />
      )}
      {remove.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('zone.kept')}
        </p>
      )}
    </Sheet>
  );
}
