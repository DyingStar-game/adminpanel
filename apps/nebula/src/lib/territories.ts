import type { V } from '@dyingstar-admin/schemas';
import type { Mark, Network } from './marks';
import type { Hierarchy, PoliticalLevel, Power } from './powers';

/** The villages one power holds, as the map paints them. */
export interface Territory {
  power: Power;
  color: string;
  villages: { id: string; at: V }[];
  /** Roads between two villages it holds: they join its patches. */
  roads: [V, V][];
}

/** The commune of each village: the simulation's, or the one `law` gives (what a narrator reads). */
export type Communes = ReadonlyMap<string, string>;

export function buildTerritories(
  hierarchy: Hierarchy,
  communes: Communes,
  marks: readonly Mark[],
  network: Network | undefined,
  level: PoliticalLevel,
): Territory[] {
  const territories = new Map<string, Territory>();
  const holder = new Map<string, { territory: Territory; at: V }>();
  for (const mark of marks) {
    if (mark.kind !== 'village') continue;
    const power = hierarchy.at(communes.get(mark.id), level);
    if (!power) continue;
    let territory = territories.get(power.id);
    if (!territory) {
      const color = hierarchy.color(power.id);
      territory = { power, color, villages: [], roads: [] };
      territories.set(power.id, territory);
    }
    territory.villages.push({ id: mark.id, at: mark.at });
    holder.set(mark.id, { territory, at: mark.at });
  }
  for (const route of network?.routes ?? []) {
    const from = holder.get(route.fromVillageId);
    const to = holder.get(route.toVillageId);
    if (route.active && from && to && from.territory === to.territory) {
      from.territory.roads.push([from.at, to.at]);
    }
  }
  return [...territories.values()];
}

/** Villages under a power, itself or through the levels below. */
export const villagesUnder = (hierarchy: Hierarchy, communes: Communes, powerId: string) =>
  [...communes].flatMap(([village, commune]) =>
    hierarchy.chain(commune).some((p) => p.id === powerId) ? [village] : [],
  );
