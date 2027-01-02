import { useState } from 'react';
import { toast } from 'sonner';
import { RouteDialog } from '@/components/organisms/RouteDialog';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useDeleteRoute } from '@/hooks/useSimulationActions';
import { formatDistance } from '@/lib/format';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import type { Network } from '~/lib/marks';
import { useView } from '~/stores/view';
import { ConfirmButton } from '../ConfirmButton';
import { RouteGoods } from './RouteGoods';
import { Sheet } from './Sheet';

/** Two lengths this close are the same one. */
const SAME_METRES = 50;

/** A route between two villages: what goes along it, and cutting it. */
export function RouteSheet({ route, world }: { route: Network['routes'][number]; world: World }) {
  const { n, locale } = useNebulaText();
  const can = useCan();
  const { select, goTo } = useView.getState();
  const cut = useDeleteRoute();
  const [editing, setEditing] = useState(false);
  const villages = world.network?.villages ?? [];
  const name = (id: string) => villages.find((v) => v.id === id)?.name ?? id;
  const ends = [route.fromVillageId, route.toVillageId];
  const carried = (world.network?.activeLegs ?? []).filter(
    (l) => l.fromVillageId && ends.includes(l.fromVillageId) && ends.includes(l.toVillageId),
  );
  const way = world.ways?.find((w) => w.routeId === route.id);
  // An admin may have written another length than the road's.
  const byRoad = way && Math.abs(way.metres - route.distanceM) < SAME_METRES;
  const lengths = [
    n(byRoad ? 'route.byRoad' : 'route.sentence', {
      distance: formatDistance(route.distanceM, locale),
    }),
    way && !byRoad && n('route.road', { distance: formatDistance(way.metres, locale) }),
    // Nothing is said of the roads while they are not known.
    !way && world.ways && route.active && n('route.noRoad'),
    !world.then && `${n('route.carried', { count: carried.length })}.`,
  ];
  return (
    <>
      <Sheet
        kind={n('kinds.route')}
        title={n('route.title', { from: name(ends[0] ?? ''), to: name(ends[1] ?? '') })}
        sentence={lengths.filter(Boolean).join(' ')}
        actions={ends.map((id) => (
          <Button
            key={id}
            size="sm"
            variant="outline"
            onClick={() => goTo({ kind: 'village', id })}
          >
            {name(id)}
          </Button>
        ))}
      >
        {!world.then && <RouteGoods legs={carried} name={name} />}
        {can('simulation.manage') && (
          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              {n('route.edit')}
            </Button>
            <ConfirmButton
              label={n('route.cut')}
              effect={n('route.cutEffect')}
              confirm={n('route.confirmCut')}
              cancel={n('engine.cancel')}
              pending={cut.isPending}
              onConfirm={() =>
                cut.mutate(route.id, {
                  onSuccess: () => {
                    toast.success(n('route.done'));
                    select(null);
                  },
                  onError: (error) => void toast.error(error.message),
                })
              }
            />
          </div>
        )}
      </Sheet>
      {editing && (
        <RouteDialog
          villages={villages.map(({ id, name }) => ({ id, name }))}
          initial={{
            fromVillageId: route.fromVillageId,
            toVillageId: route.toVillageId,
            distanceKm: route.distanceM / 1000,
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}
