import type { Query } from '@tanstack/react-query';

/** What could not be loaded, and what it was answered. */
export interface Failure {
  what: string;
  why: string;
}

/** Files of the ground are read outside the query cache: how many of each were refused. */
const tiles = new Map<string, number>();

export function tileRefused(path: string, status: number) {
  const what = `terrain/${path} (${status})`;
  tiles.set(what, (tiles.get(what) ?? 0) + 1);
}

export const failuresOf = (queries: readonly Query[]): Failure[] => [
  ...queries.flatMap(({ queryKey, state }) =>
    state.error ? [{ what: queryKey.join(' / '), why: state.error.message }] : [],
  ),
  ...[...tiles].map(([what, count]) => ({ what, why: `× ${count}` })),
];
