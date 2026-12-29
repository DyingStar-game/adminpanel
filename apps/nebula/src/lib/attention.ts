import type { StockHealth } from '@/lib/simulation';
import { compareHealth, villageHealth, type Network } from './marks';

export type AttentionKind = 'report' | 'shortage' | 'placeName' | 'simulation';

/** One line of "To handle": alike things are one line with a count. */
export interface Attention {
  key: string;
  kind: AttentionKind;
  count: number;
  /** The resource short in these villages. */
  resourceId?: string;
  villageIds?: string[];
  /** `paused` or `failed`, for the simulation itself. */
  state?: 'paused' | 'failed';
}

export interface Shortage {
  resourceId: string;
  villageIds: string[];
  worst: StockHealth;
}

/** Resources short somewhere, the most widespread first, each with its villages worst first. */
export function shortages(network: Network | undefined): Shortage[] {
  const byResource = new Map<string, { id: string; health: StockHealth }[]>();
  for (const village of network?.villages ?? []) {
    for (const { resourceId } of village.stocks) {
      const health = villageHealth(village, resourceId);
      if (health !== 'empty' && health !== 'below') continue;
      byResource.set(resourceId, [
        ...(byResource.get(resourceId) ?? []),
        { id: village.id, health },
      ]);
    }
  }
  return [...byResource]
    .map(([resourceId, villages]) => {
      const sorted = villages.sort((a, b) => compareHealth(a.health, b.health));
      return {
        resourceId,
        villageIds: sorted.map((v) => v.id),
        worst: sorted[0]?.health ?? 'below',
      };
    })
    .sort((a, b) => b.villageIds.length - a.villageIds.length);
}

/**
 * What waits for someone (ADR 0035): the simulation when it stopped, then players' reports, then
 * shortages, then names to review. Sources the account may not read are passed as undefined.
 */
export function buildAttention(sources: {
  reports?: number | undefined;
  placeNames?: number | undefined;
  network?: Network | undefined;
  simulation?: { paused: boolean; lastError?: string | null | undefined } | undefined;
}): Attention[] {
  const { reports = 0, placeNames = 0, network, simulation } = sources;
  const state = simulation?.lastError ? 'failed' : simulation?.paused ? 'paused' : null;
  return [
    ...(state ? [{ key: 'simulation', kind: 'simulation', count: 1, state } as const] : []),
    ...(reports ? [{ key: 'reports', kind: 'report', count: reports } as const] : []),
    ...shortages(network).map(
      ({ resourceId, villageIds }) =>
        ({
          key: `shortage/${resourceId}`,
          kind: 'shortage',
          count: villageIds.length,
          resourceId,
          villageIds,
        }) as const,
    ),
    ...(placeNames ? [{ key: 'placeNames', kind: 'placeName', count: placeNames } as const] : []),
  ];
}
