import type { SimulationResource } from '@dyingstar-admin/contracts/universesimulator';

/** Dug from the ground, made from another, or neither (water, food: brought in). */
export type ResourceNature = 'raw' | 'refined' | 'other';

export interface Resource extends SimulationResource {
  /** Its name in the language on screen. */
  label: string;
  nature: ResourceNature;
}

/** The catalogue, each resource followed by what is made from it. */
export function catalogue(items: readonly SimulationResource[], locale: string): Resource[] {
  const inputs = new Set(items.flatMap((r) => (r.refinedFrom ? [r.refinedFrom] : [])));
  const known = items
    .map((r): Resource => ({
      ...r,
      label: (locale === 'fr' && r.nameFr) || r.name,
      nature: r.refinedFrom
        ? 'refined'
        : r.category === 'ore' || inputs.has(r.code)
          ? 'raw'
          : 'other',
    }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
  const codes = new Set(known.map((r) => r.code));
  const placed = new Set<string>();
  const withProducts = (r: Resource): Resource[] => {
    if (placed.has(r.code)) return [];
    placed.add(r.code);
    return [r, ...known.filter((p) => p.refinedFrom === r.code).flatMap(withProducts)];
  };
  const roots = known.filter((r) => !r.refinedFrom || !codes.has(r.refinedFrom));
  // Whatever a loop would leave out is still listed.
  return [...roots, ...known].flatMap(withProducts);
}
