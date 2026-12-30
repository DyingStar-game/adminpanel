import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSaveZone } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { ApiError } from '@/lib/api';
import { useCentres } from '~/hooks/useZoneSpots';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { LEAST_RADIUS_M, placeUnder } from '~/lib/zones';
import { useView } from '~/stores/view';
import { LIST_PLACE, Panel } from './Panel';

interface ZoneDrawingProps {
  world: World;
  body: Body;
  /** The villages a zone can be in, and how far each goes. */
  places: readonly { placeId: string; radiusM: number }[];
}

/** Drawing a zone: a click on the ground is its middle, then its size and its name. */
export function ZoneDrawing({ world, body, places }: ZoneDrawingProps) {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const text = useLawText();
  const { drawing, draw, select } = useView();
  const centres = useCentres(world);
  const save = useSaveZone();
  const [name, setName] = useState(drawing?.name ?? '');
  if (!drawing) return null;
  const { id, at, radiusM } = drawing;
  const place = at && placeUnder(at, places, centres, body.radius);
  const authority = text.topAuthority;
  const ready = place && authority && name.trim() !== '' && radiusM >= LEAST_RADIUS_M;
  const title = n(id ? 'zone.move' : 'zone.new');
  return (
    <Panel aria-label={title} className={LIST_PLACE}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p role="status" className="text-sm text-fg-2">
        {!at
          ? n('zone.click')
          : place
            ? n('zone.in', { place: text.placeName(place.placeId) })
            : n('zone.nowhere')}
      </p>
      <label className="flex flex-col gap-1 text-xs text-fg-2">
        {t('laws.zones.name')}
        <Input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-xs text-fg-2">
        {t('laws.zones.radiusM')}
        <Input
          type="number"
          min={LEAST_RADIUS_M}
          value={radiusM || ''}
          onChange={(event) => draw({ ...drawing, radiusM: Number(event.target.value) })}
        />
      </label>
      {save.error && (
        <p role="alert" className="text-sm text-destructive">
          {save.error instanceof ApiError ? save.error.message : n('desk.failed')}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={!ready || save.isPending}
          onClick={() => {
            if (!ready) return;
            save.mutate(
              {
                id,
                zone: {
                  authorityId: authority,
                  placeId: place.placeId,
                  name: name.trim(),
                  eastM: place.eastM,
                  northM: place.northM,
                  radiusM,
                },
              },
              {
                onSuccess: (zone) => {
                  draw(null);
                  if (zone) select({ kind: 'zone', id: zone.id });
                },
              },
            );
          }}
        >
          {n('zone.save')}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => draw(null)}>
          {n('desk.back')}
        </Button>
      </div>
    </Panel>
  );
}
