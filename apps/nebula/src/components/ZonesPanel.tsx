import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useZones } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { formatDistance } from '@/lib/format';
import { lawErrorKey } from '@/lib/lawErrors';
import { useZoneSpots } from '~/hooks/useZoneSpots';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { useView } from '~/stores/view';
import { DeskRow } from './desk/DeskRow';
import { ListPanel } from './ListPanel';
import { ZoneDrawing } from './ZoneDrawing';

const ROWS = 50;
/** What a new zone starts with (metres). */
const NEW = { id: null, name: '', at: null, radiusM: 30 };
/** A zone fills about this many pixels once one is over it. */
const SEEN_PIXELS = 160;

/** The zones laws can name: on the map, by name here; a new one is a click on the ground. */
export function ZonesPanel({ world, body }: { world: World; body: Body | undefined }) {
  const { t } = useTranslation();
  const { n, locale } = useNebulaText();
  const text = useLawText();
  const { data, error } = useZones();
  const { drawing, draw, selection, flyTo } = useView();
  const [filter, setFilter] = useState('');
  const spots = new Map(useZoneSpots(world, body?.radius ?? 0).map((z) => [z.id, z]));
  const wanted = filter.trim().toLowerCase();
  const found = (data?.items ?? [])
    .map((zone) => ({ zone, name: text.zoneName(zone), place: text.placeName(zone.placeId) }))
    .filter(({ name, place }) => `${name} ${place}`.toLowerCase().includes(wanted))
    .sort(
      (a, b) =>
        Number(b.zone.drawn) - Number(a.zone.drawn) ||
        a.place.localeCompare(b.place, undefined, { numeric: true }) ||
        a.name.localeCompare(b.name),
    );
  if (drawing && body && data)
    return <ZoneDrawing key={drawing.id} world={world} body={body} places={data.places} />;
  return (
    <ListPanel title={n('tools.zones')}>
      <p className="text-sm text-fg-2">{n('zone.about')}</p>
      <Button size="sm" className="self-start" onClick={() => draw(NEW)}>
        {n('zone.new')}
      </Button>
      {error && <p className="text-sm text-fg-2">{t(lawErrorKey(error))}</p>}
      <Input
        type="search"
        value={filter}
        placeholder={n('list.filter')}
        aria-label={n('list.filter')}
        onChange={(event) => setFilter(event.target.value)}
      />
      <ul className="-mx-2 min-h-0 overflow-y-auto">
        {found.slice(0, ROWS).map(({ zone, name, place }) => (
          <li key={zone.id}>
            <DeskRow
              title={name}
              detail={zone.drawn ? place : `${place} · ${n('zone.made')}`}
              aside={formatDistance(zone.radiusM, locale)}
              picked={selection?.id === zone.id}
              onPick={() => {
                const spot = spots.get(zone.id);
                if (spot)
                  flyTo({ kind: 'zone', id: zone.id }, spot.at, (2 * zone.radiusM) / SEEN_PIXELS);
              }}
            />
          </li>
        ))}
      </ul>
      {found.length > ROWS && (
        <p className="text-xs text-fg-3">{n('list.shown', { shown: ROWS, total: found.length })}</p>
      )}
    </ListPanel>
  );
}
