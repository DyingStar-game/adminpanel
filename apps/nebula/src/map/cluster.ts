import type { Mark } from '~/lib/marks';

export interface Placed {
  mark: Mark;
  x: number;
  y: number;
}

export interface Cluster extends Placed {
  /** Things under this sign, itself included. */
  members: Mark[];
}

/**
 * Neighbours of the same family drawn as one sign with a count, so that two signs never cover
 * each other however many things there are. `placed` comes most important first: it keeps its own
 * place, the others join it. One pass over a grid: ten thousand things take a few milliseconds.
 */
export function cluster(placed: readonly Placed[], gap: number): Cluster[] {
  const grid = new Map<string, Cluster[]>();
  const clusters: Cluster[] = [];
  for (const item of placed) {
    const gx = Math.floor(item.x / gap);
    const gy = Math.floor(item.y / gap);
    let host: Cluster | undefined;
    for (let dx = -1; dx <= 1 && !host; dx++) {
      for (let dy = -1; dy <= 1 && !host; dy++) {
        host = grid
          .get(`${item.mark.kind}/${gx + dx}/${gy + dy}`)
          ?.find((c) => Math.hypot(c.x - item.x, c.y - item.y) < gap);
      }
    }
    if (host) {
      host.members.push(item.mark);
      continue;
    }
    const own = { ...item, members: [item.mark] };
    clusters.push(own);
    const key = `${item.mark.kind}/${gx}/${gy}`;
    grid.set(key, [...(grid.get(key) ?? []), own]);
  }
  return clusters;
}

/** Keeps the names that do not run over one already written; the first ones win. */
export function createLabelSpace() {
  const taken: { x: number; y: number; w: number; h: number }[] = [];
  return (x: number, y: number, w: number, h: number) => {
    if (taken.some((t) => x < t.x + t.w && x + w > t.x && y < t.y + t.h && y + h > t.y))
      return false;
    taken.push({ x, y, w, h });
    return true;
  };
}
