import { useMemo } from 'react';
import { buildHeat, HEATS, type Heat } from '~/lib/heat';
import { useView } from '~/stores/view';
import { useVillagePrices } from './useCommerce';
import { useLayer } from './useLayer';
import { useResources } from './useResources';
import type { World } from './useWorld';

/** The heat asked for over the economy, for the resource looked at; none by default. */
export function useHeat({ network, marks }: Pick<World, 'network' | 'marks'>): Heat | null {
  const id = useLayer(HEATS);
  const resource = useView((s) => s.resource);
  const resources = useResources(id !== null);
  const prices = useVillagePrices(id === 'price').data?.items;
  return useMemo(() => {
    if (!id || !network) return null;
    const mass = new Map(resources.map((r) => [r.id, r.massPerUnitKg]));
    return buildHeat(id, network, marks, (r) => mass.get(r) ?? 1, resource, prices);
  }, [id, network, marks, resources, resource, prices]);
}
