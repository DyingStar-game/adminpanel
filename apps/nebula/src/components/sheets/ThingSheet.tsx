import { latLonOf, type V } from '@dyingstar-admin/schemas';
import { formatDistance } from '@/lib/format';
import { usePicked } from '~/hooks/usePicked';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { isDay, type Body } from '~/lib/bodies';
import { nearest, type Mark } from '~/lib/marks';
import { useView } from '~/stores/view';
import { ChainSheet } from './ChainSheet';
import { NpcSheet } from './NpcSheet';
import { ObjectSheet } from './ObjectSheet';
import { PlayerSheet } from './PlayerSheet';
import { PowerSheet } from './PowerSheet';
import { RouteSheet } from './RouteSheet';
import { VillageSheet } from './VillageSheet';
import { VillageWeather } from './VillageWeather';

interface ThingSheetProps {
  body: Body;
  world: World;
  sun: V | null;
}

/** The sheet of what is picked, and where it stands: beside which village, by day or by night. */
export function ThingSheet({ body, world, sun }: ThingSheetProps) {
  const { n, locale } = useNebulaText();
  const selection = useView((s) => s.selection);
  const mark = usePicked(selection, world);
  if (!selection) return null;
  if (selection.kind === 'route') {
    const route = world.network?.routes.find((r) => r.id === selection.id);
    return route ? <RouteSheet route={route} world={world} /> : null;
  }
  if (selection.kind === 'power') {
    const power = world.hierarchy.get(selection.id);
    return power ? <PowerSheet key={power.id} power={power} world={world} /> : null;
  }
  if (selection.kind === 'resource') {
    return <ChainSheet key={selection.id} id={selection.id} world={world} />;
  }
  if (!mark) return null;
  return <Of mark={mark} where={whereIs(mark)} body={body} world={world} />;

  function whereIs(of: Mark): string {
    const { lat, lon } = latLonOf(of.at);
    const degrees = (value: number) => `${value.toFixed(3)}°`;
    const near =
      of.kind === 'village'
        ? null
        : nearest(
            world.marks.filter((m) => m.kind === 'village' && m.name),
            of.at,
            body.radius,
          );
    return [
      ...(near
        ? [
            n('sheet.near', {
              distance: formatDistance(near.distance, locale),
              place: near.mark.name ?? '',
            }),
          ]
        : []),
      ...(of.inside ? [n('sheet.inside')] : []),
      n(isDay(of.at, sun) ? 'sheet.day' : 'sheet.night'),
      n('sheet.coordinates', { lat: degrees(lat), lon: degrees(lon) }),
    ].join(' · ');
  }
}

function Of({ mark, where, body, world }: { mark: Mark; where: string; body: Body; world: World }) {
  if (mark.kind === 'village')
    return (
      <VillageSheet
        key={mark.id}
        mark={mark}
        where={where}
        world={world}
        weather={<VillageWeather mark={mark} body={body} />}
      />
    );
  if (mark.kind === 'npc')
    return <NpcSheet key={mark.id} mark={mark} where={where} world={world} />;
  if (mark.kind === 'player') return <PlayerSheet key={mark.id} mark={mark} where={where} />;
  return <ObjectSheet key={mark.id} mark={mark} where={where} body={body} />;
}
