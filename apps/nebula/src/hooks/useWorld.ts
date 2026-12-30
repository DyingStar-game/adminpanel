import { useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BodyMapResponseSchema, PaginatedItemsSchema } from '@dyingstar-admin/schemas';
import { zListRemoteNpcsResponse } from '@dyingstar-admin/contracts/npc';
import { useLiveInterval } from '@/hooks/useLive';
import { useSimulationDashboard, useSimulationNetwork } from '@/hooks/useSimulation';
import { apiGet } from '@/lib/api';
import { toBody, type Body } from '~/lib/bodies';
import { buildMarks, isPlace, type NpcStates } from '~/lib/marks';
import { useView } from '~/stores/view';
import { useAccess } from './useAccess';
import { useOnline } from './useOnline';
import { useNetworkThen } from './usePast';
import { usePolitics } from './usePolitics';
import { useRoads } from './useRoads';

/** Bodies move a little: their place is read again every minute, as the game saves it. */
const EPHEMERIS_MS = 60_000;
/** By the thousands on a planet: read only when objects are looked at (counted otherwise). */
const SCENERY = [
  'simple_building',
  'miningrock',
  'spawnbuilding',
  'storage_area',
  'crate_container',
  'vehicle_lift',
  'box',
];

const items = (type: string) => () =>
  apiGet(`/api/items?object_type=${type}&page=1&page_size=1000`, PaginatedItemsSchema);

/** The stars, planets and moons, where the game has them now. */
export function useBodies(): { bodies: Body[]; ready: boolean; failed: boolean } {
  const allowed = useAccess()({ service: 'persistence', permission: 'persistence.read' });
  const options = { enabled: allowed, refetchInterval: EPHEMERIS_MS };
  const planets = useQuery({
    queryKey: ['nebula', 'planets'],
    queryFn: items('planet'),
    ...options,
  });
  const stars = useQuery({ queryKey: ['nebula', 'stars'], queryFn: items('star'), ...options });
  const bodies = useMemo(
    () =>
      [...(stars.data?.items ?? []), ...(planets.data?.items ?? [])].flatMap((item) => {
        const body = toBody(item);
        return body ? [body] : [];
      }),
    [stars.data, planets.data],
  );
  return {
    bodies,
    ready: !!planets.data && !!stars.data,
    failed: !allowed || planets.isError || stars.isError,
  };
}

const NOBODY: NpcStates = new Map();

/** What NPC clients say their NPCs do now, by NPC; undefined while it is not known. */
function useNpcStates(): NpcStates | undefined {
  const enabled = useAccess()({ service: 'npc', permission: 'npc.view' });
  const refetchInterval = useLiveInterval('list', enabled);
  const { data } = useQuery({
    queryKey: ['npc', 'remote-npcs'],
    queryFn: () => apiGet('/api/npc/remote-npcs', zListRemoteNpcsResponse),
    enabled,
    refetchInterval,
  });
  return useMemo(
    () =>
      data &&
      new Map(
        data.items.map((npc) => {
          const status = npc.client?.state?.status;
          return [npc.id, typeof status === 'string' ? status : null];
        }),
      ),
    [data],
  );
}

/** Everything on a body, from the services the account may read; the rest is left out. */
export function useWorld(bodyId: string | null) {
  const access = useAccess();
  const subject = useView((s) => s.subject);
  const resource = useView((s) => s.resource);
  // Placing something wants all that stands around: the ground is as high as the closest.
  const placing = useView((s) => s.placing !== null);
  const hide = subject === 'objects' || placing ? '' : `?hide=${SCENERY.join(',')}`;
  const readsMap = access({ service: 'persistence', permission: 'persistence.read' });
  const refetchInterval = useLiveInterval('counts');
  const map = useQuery({
    queryKey: ['body-map', bodyId, 'nebula', hide],
    queryFn: () => apiGet(`/api/bodies/${bodyId}/map${hide}`, BodyMapResponseSchema),
    enabled: !!bodyId && readsMap,
    placeholderData: keepPreviousData,
    refetchInterval,
  });
  const simulated = access({ service: 'universesimulator', permission: 'simulation.view' });
  const readsNetwork = useSimulationNetwork(undefined, simulated);
  const now = readsNetwork.data;
  const then = useNetworkThen(now);
  const network = then?.network ?? now;
  // Only the body the villages are on has roads between them.
  const home = useSimulatedBody();
  const ways = useRoads(simulated && !!bodyId && bodyId === home);
  const states = useNpcStates();
  const online = useOnline();
  const politics = usePolitics(now);
  const points = map.data?.body.object_uuid === bodyId ? map.data : undefined;
  const marks = useMemo(() => {
    const all = buildMarks(points, network, states, resource, online);
    // Where things that move were is not written down: only places are shown in the past.
    return then ? all.filter(isPlace) : all;
  }, [points, network, then, states, resource, online]);
  return {
    marks,
    network,
    /** The network of the present, whatever the instant looked at. */
    now,
    /** The instant looked at, when one went back in time. */
    then: then?.time ?? null,
    ways,
    states: states ?? NOBODY,
    online,
    ...politics,
    loading: map.isPending && !!bodyId && readsMap,
    failed: map.isError,
    counts: points?.counts ?? [],
    /** What altitudes are counted from (metres from the centre of the body). */
    groundRadius: points?.referenceRadius ?? 0,
  };
}
export type World = ReturnType<typeof useWorld>;

/** The body the simulation runs on, as its federation names it. */
export function useSimulatedBody(): string | undefined {
  const enabled = useAccess()({ service: 'universesimulator', permission: 'simulation.view' });
  return useSimulationDashboard(enabled).data?.federation?.planetPoiUuid ?? undefined;
}
