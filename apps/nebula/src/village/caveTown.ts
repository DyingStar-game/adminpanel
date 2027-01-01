/**
 * A cave as a town of its own, drawn by the same painter as the villages: its rooms and galleries
 * opened from above, at their true depth under its mouth.
 */
import { dot, type V } from '@dyingstar-admin/schemas';
import type { Cave } from '@dyingstar-admin/contracts/universesimulator';
import { directionTo } from '~/lib/caves';
import { dugSolids, type P3, type Tunnel } from './dug';
import { upright, type Solid } from './kit';
import { emptyLists, frameAt, packed, put, type Town } from './town';

const ROCK = { floor: '#6f6478', wall: '#a79bb3' };
const WALL_M = 2.5;
/** How uneven its walls are. */
const ROUGH = 0.2;

export function caveTown(cave: Cave): Town {
  const at = directionTo(cave.entrance);
  const { east, south } = frameAt(at);
  const local = (point: V): P3 => {
    const from: V = [
      point[0] - cave.entrance[0],
      point[1] - cave.entrance[1],
      point[2] - cave.entrance[2],
    ];
    return [dot(from, east), Math.min(0, dot(from, at)), dot(from, south)];
  };
  const tunnels: Tunnel[] = [
    ...cave.rooms.map((room) => {
      const middle = local(room.at);
      return { a: middle, b: middle, half: room.radius, ...ROCK };
    }),
    ...cave.galleries.flatMap(({ width, points }) =>
      points.slice(1).map((point, i) => ({
        a: local(points[i] as V),
        b: local(point),
        half: width / 2,
        ...ROCK,
      })),
    ),
  ];
  const mouth: Solid = {
    shape: 'cylinder',
    tone: '#1d1a18',
    matrix: upright([0, 0, 0], [5, 0.4, 5]),
  };
  const lists = emptyLists();
  put(lists, [mouth, ...dugSolids(tunnels, WALL_M, ROUGH)]);
  return {
    id: `cave:${cave.id}`,
    at,
    cave: true,
    below: (up) => up,
    solids: packed(lists),
    inside: packed(emptyLists()),
    streets: new Float32Array(),
    rocks: [],
    seated: [],
    posts: [],
    depths: [],
    floor: null,
  };
}
