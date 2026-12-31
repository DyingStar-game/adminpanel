import { z } from 'zod';
import { zNetwork, zNetworkVillage, zResource } from './generated/zod.gen';

/**
 * What the service answers about refining and its `openapi.yaml` does not say yet (its
 * `src/db/catalog.rs` and `src/db/world.rs`, read 2026-12-29). Optional: an older service leaves
 * them out. To drop once the contract has them.
 */
const zRefinedResource = zResource.extend({
  /** Code of the resource it is made from: ingots from crushed ore. None: it is not made. */
  refinedFrom: z.string().nullish(),
  nameFr: z.string().nullish(),
});
export type SimulationResource = z.infer<typeof zRefinedResource>;
export const zResourceCatalogue = z.object({ items: z.array(zRefinedResource) });

/** The network, with the villages that have a refinery. */
export const zRefiningNetwork = zNetwork.extend({
  villages: z.array(zNetworkVillage.and(z.object({ refines: z.boolean().optional() }))),
});
