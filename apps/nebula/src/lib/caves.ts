/**
 * The caves the game reports (points of the planet's frame, in metres), and who stands in which.
 */
import { normalize, type V } from '@dyingstar-admin/schemas';
import type { Cave } from '@dyingstar-admin/contracts/universesimulator';

/** Beyond a room's or a gallery's half width, one is still said to be in it (metres). */
const SLACK = 2;

/** The way one looks at a point of the planet's frame from its centre. */
export const directionTo = (point: V): V => normalize(point) ?? [0, 1, 0];

const apart = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function fromSegment(p: V, a: V, b: V) {
  const ab: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
  const along =
    ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / (length || 1);
  const t = Math.min(1, Math.max(0, along));
  return apart(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]);
}

export interface InCave {
  cave: Cave;
  /** Null in a gallery between two rooms. */
  room: Cave['rooms'][number] | null;
  /** Metres under the cave's entrance. */
  depth: number;
}

/** Where in a cave a point of the planet's frame lies; null outside every cave. */
export function inCave(caves: readonly Cave[], point: V): InCave | null {
  for (const cave of caves) {
    const room = cave.rooms.find((r) => apart(point, r.at) <= r.radius + SLACK) ?? null;
    const inside =
      room ||
      cave.galleries.some((g) =>
        g.points.some(
          (b, i) => i > 0 && fromSegment(point, g.points[i - 1] as V, b) <= g.width / 2 + SLACK,
        ),
      );
    if (inside)
      return {
        cave,
        room,
        depth: Math.max(0, Math.hypot(...cave.entrance) - Math.hypot(...point)),
      };
  }
  return null;
}
