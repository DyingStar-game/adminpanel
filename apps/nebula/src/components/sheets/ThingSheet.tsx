import { latLonOf, type V } from '@dyingstar-admin/schemas';
import { formatDistance } from '@/lib/format';
import type { Eventful } from '~/hooks/useEvents';
import { usePicked } from '~/hooks/usePicked';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { isDay, type Body } from '~/lib/bodies';
import { nearest, type Mark } from '~/lib/marks';
import { useView } from '~/stores/view';
import { useGameMapOf } from '~/hooks/useGameMap';
import { inCave } from '~/lib/caves';
import { ChainSheet } from './ChainSheet';
import { CorporationSheet } from './CorporationSheet';
import { LawSheet } from './LawSheet';
import { NoteSheet } from './NoteSheet';
import { NpcSheet } from './NpcSheet';
import { ObjectSheet } from './ObjectSheet';
import { OrderSheet } from './OrderSheet';
import { PersonSheet } from './PersonSheet';
import { PlayerSheet } from './PlayerSheet';
import { PowerSheet } from './PowerSheet';
import { RouteSheet } from './RouteSheet';
import { Machines } from './Machines';
import { VillageEvents } from './VillageEvents';
import { VillageSheet } from './VillageSheet';
import { VillageWeather } from './VillageWeather';
import { ZoneSheet } from './ZoneSheet';

interface ThingSheetProps {
  body: Body;
  world: World;
  sun: V | null;
  /** What the villages live through; none in the past. */
  eventful?: Eventful | null;
}

/** The sheet of what is picked, and where it stands: beside which village, by day or by night. */
export function ThingSheet({ body, world, sun, eventful = null }: ThingSheetProps) {
  const { n, locale } = useNebulaText();
  const selection = useView((s) => s.selection);
  const mark = usePicked(selection, world);
  const { caves } = useGameMapOf(body);
  if (!selection) return null;
  if (selection.kind === 'route') {
    const route = world.network?.routes.find((r) => r.id === selection.id);
    return route ? <RouteSheet route={route} world={world} /> : null;
  }
  if (selection.kind === 'power') {
    const power = world.hierarchy.get(selection.id);
    return power ? <PowerSheet key={power.id} power={power} world={world} /> : null;
  }
  if (selection.kind === 'order') {
    return <OrderSheet key={selection.id} id={selection.id} world={world} />;
  }
  if (selection.kind === 'law') return <LawSheet key={selection.id} id={selection.id} />;
  if (selection.kind === 'note')
    return <NoteSheet key={selection.id} id={selection.id} body={body} />;
  if (selection.kind === 'corporation') {
    return <CorporationSheet key={selection.id} id={selection.id} />;
  }
  if (selection.kind === 'zone') {
    return <ZoneSheet key={selection.id} id={selection.id} world={world} body={body} />;
  }
  if (selection.kind === 'resource') {
    return <ChainSheet key={selection.id} id={selection.id} world={world} />;
  }
  // People are known off the map too.
  if (!mark) return <PersonSheet selection={selection} world={world} />;
  return <Of mark={mark} where={whereIs(mark)} body={body} world={world} eventful={eventful} />;

  /** The cave whoever may go under the ground is in. */
  function underground({ at, height }: Mark): string[] {
    if (height === undefined) return [];
    const r = body.radius + height;
    const found = inCave(caves, [at[0] * r, at[1] * r, at[2] * r]);
    if (!found) return [];
    const { cave, room, depth } = found;
    return [
      n(room ? 'sheet.inRoom' : 'sheet.inCave', {
        cave: cave.name,
        room: room?.name ?? '',
        depth: formatDistance(depth, locale),
      }),
    ];
  }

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
      ...underground(of),
    ].join(' · ');
  }
}

function Of({
  mark,
  where,
  body,
  world,
  eventful,
}: {
  mark: Mark;
  where: string;
  body: Body;
  world: World;
  eventful: Eventful | null;
}) {
  if (mark.kind === 'village')
    return (
      <VillageSheet
        key={mark.id}
        mark={mark}
        where={where}
        world={world}
        events={
          <>
            <VillageEvents mark={mark} eventful={eventful} />
            <Machines village={mark.id} />
          </>
        }
        weather={<VillageWeather mark={mark} body={body} />}
      />
    );
  if (mark.kind === 'npc')
    return <NpcSheet key={mark.id} id={mark.id} mark={mark} where={where} world={world} />;
  if (mark.kind === 'player')
    return <PlayerSheet key={mark.id} id={mark.id} name={mark.name} where={where} />;
  return <ObjectSheet key={mark.id} mark={mark} where={where} body={body} />;
}
