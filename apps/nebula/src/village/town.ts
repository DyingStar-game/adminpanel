import { cross, normalize, type Standing, type V } from '@dyingstar-admin/schemas';
import rocks from '~/lib/rocks.json';
import {
  insideOf,
  KIT,
  SHAPES,
  solidsOf,
  upright,
  type Layout,
  type Shape,
  type Solid,
} from './kit';
import { seatOf, vehicleOf } from './vehicle';
import { levelHeight, mineDepths, mineFloors, minePosts, type Post } from '~/mine/floors';

/** Numbers per solid on the graphics card: its matrix, its colour, how much it is there. */
export const SOLID_FLOATS = 16;
/** Numbers per corner of a street: east, south, tone. */
export const STREET_FLOATS = 3;

/** A village ready to be drawn, in metres around its middle: +x east, +y up, +z south. */
export interface Town {
  id: string;
  /** Direction of its middle from the body's centre. */
  at: V;
  /** Solids of each shape, `SOLID_FLOATS` each. */
  solids: Record<Shape, Float32Array>;
  /** What shows with the roofs off: floors, furniture. */
  inside: Record<Shape, Float32Array>;
  /** Of a village whose plan is known: where its own frame lies, and the crowd the game has there. */
  village?: {
    layout: string;
    crowd: Standing['crowd'];
    alarm?: Standing['alarm'];
    x: number;
    z: number;
    turn: number;
  };
  /** Triangles of its streets, `STREET_FLOATS` a corner. */
  streets: Float32Array;
  /** What may be picked in it one by one, and is no mark of the map. */
  rocks: { id: string; mineral: string | null; at: V }[];
  /** Where miners stand down its mines, in its own frame. */
  posts: Post[];
  /** How deep each level of its mine lies; none without a mine. */
  depths: number[];
  /** The only level of the mine that shows; all of them when null. */
  floor: number | null;
  /** The height it draws someone who is that far under the ground in the game (metres, negative). */
  below?: (up: number) => number;
  /** A cave: it draws those under the ground only. */
  cave?: boolean;
  /** Who the game has in a seat of one of its vehicles, and where that seat is. */
  seated: { id: string; x: number; z: number; turn: number }[];
}

/** What the game has not placed yet (no player ever came near) is drawn paler, from its plan. */
const PLANNED = 0.55;
/**
 * Most buildings of the game are still bare grey: those are tinted by what they are for, so that a
 * town reads at a glance. A building with colours of its own keeps them.
 */
const BARE = '#8f9194';
const USES: readonly (readonly [string, string])[] = [
  ['/civic/', '#7f93ad'],
  ['/commerce/', '#6fa39a'],
  ['/houses/', '#b98a6a'],
  ['/power/', '#a9a06a'],
  ['/mines/', '#a08468'],
  ['/metallurgy/', '#a3796c'],
];
const toneFor = (scene: string | null) => USES.find(([part]) => scene?.includes(part))?.[1] ?? BARE;
/** The ground's own colour is not told: a plain stone. */
const STONE = '#9a8f86';
/** What a rock holds shows at its top, this large beside it. */
const VEIN = { size: 0.42, raise: 0.34 };
const SMALL_ROCK = [1.6, 0.9, 1];
const ROCK_SIZES: Record<string, number[] | undefined> = rocks.sizes;
const ORES: Record<string, string | undefined> = rocks.minerals;
/** Furniture the game left bare. */
const WOOD = '#86684e';
const FENCE_WIDTH = 0.15;
const FENCE_TONE = '#6c6f73';
const TONES = { road: 0, path: 1 } as const;

/** `at` in the frame of what stands at `x`, `z`, turned by `turn`. */
const around = (x: number, z: number, turn: number) => {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return (px: number, pz: number): [number, number] => [
    x + px * cos + pz * sin,
    z - px * sin + pz * cos,
  ];
};

type Lists = Record<Shape, number[]>;
export const emptyLists = () =>
  Object.fromEntries(SHAPES.map((shape) => [shape, [] as number[]])) as unknown as Lists;
export const packed = (lists: Lists) =>
  Object.fromEntries(
    SHAPES.map((shape) => [shape, new Float32Array(lists[shape])]),
  ) as unknown as Record<Shape, Float32Array>;

/** Directions of a place's east and south, on its body. */
export function frameAt(at: V): { east: V; south: V } {
  const east = normalize(cross([0, 1, 0], at)) ?? ([1, 0, 0] as V);
  const [x, y, z] = cross(at, east);
  return { east, south: [-x, -y, -z] };
}

/** Of the ground's own colour, a rock would not be seen on it. */
const lighter = (hex: string) =>
  `#${rgb(hex)
    .map((v) =>
      Math.round((v + (1 - v) * 0.35) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** A rock of its ground's colour, what it holds breaking its surface. */
function rockOf(scene: string | null, { color, mineral }: NonNullable<Standing['rock']>): Solid[] {
  const [width = 1, height = 1, depth = 1] = ROCK_SIZES[scene ?? ''] ?? SMALL_ROCK;
  const stone: Solid = {
    shape: 'rock',
    tone: lighter(color ?? STONE),
    matrix: upright([0, height * 0.4, 0], [width, height, depth]),
  };
  const ore = mineral ? ORES[mineral] : undefined;
  if (!ore) return [stone];
  const { size, raise } = VEIN;
  const vein = upright(
    [width * 0.12, height * (0.4 + raise), depth * 0.08],
    [width * size, height * size, depth * size],
    1,
  );
  return [stone, { shape: 'rock', tone: ore, matrix: vein }];
}

/** Writes solids standing at `x`, `z` of a town, turned by `turn`, into its lists. */
export function put(
  into: Lists,
  solids: readonly Solid[],
  x = 0,
  z = 0,
  turn = 0,
  there = 1,
  use = BARE,
) {
  const place = around(x, z, turn);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (const { shape, tone, matrix: m } of solids) {
    const paint = rgb(tone === BARE ? use : tone);
    const list = into[shape];
    for (const i of [0, 3, 6]) {
      const [a = 0, b = 0, c = 0] = m.slice(i, i + 3);
      list.push(a * cos + c * sin, b, -a * sin + c * cos);
    }
    const [px, pz] = place(m[9] ?? 0, m[11] ?? 0);
    list.push(px, m[10] ?? 0, pz, ...paint, there);
  }
}

export function buildTown(
  id: string,
  at: V,
  items: readonly Standing[],
  floor: number | null = null,
): Town {
  const lists = emptyLists();
  const inside = emptyLists();
  const add = (
    solids: readonly Solid[],
    x: number,
    z: number,
    turn: number,
    there: number,
    use = BARE,
    into = lists,
  ) => put(into, solids, x, z, turn, there, use);

  // The ground is drawn flat: everything stands on it, whatever its height in the game.
  let built = 0;
  const { east, south } = frameAt(at);
  const picked: Town['rocks'] = [];
  const seated: Town['seated'] = [];
  const posts: Town['posts'] = [];
  let depths: number[] = [];
  for (const item of items) {
    if (item.rock) {
      add(rockOf(item.scene, item.rock), item.x, item.z, item.turn, 1);
      const [e, s] = [item.x / item.distance, item.z / item.distance];
      const to = at.map((v, i) => v + (east[i] ?? 0) * e + (south[i] ?? 0) * s) as V;
      picked.push({ id: item.object_uuid, mineral: item.rock.mineral, at: normalize(to) ?? at });
      continue;
    }
    for (const [seat, who] of Object.entries(item.seats ?? {})) {
      const [x, z] = seatOf(item.scene ?? '', seat) ?? [];
      if (x === undefined || z === undefined) continue;
      const [px, pz] = around(item.x, item.z, item.turn)(x, z);
      seated.push({ id: who, x: px, z: pz, turn: item.turn });
    }
    if (item.mine) {
      add(mineFloors(item.mine, floor), item.x, item.z, item.turn, 1);
      const levels = mineDepths(item.mine);
      if (levels.length > depths.length) depths = levels;
      const place = around(item.x, item.z, item.turn);
      posts.push(...minePosts(item.mine).map(([x, z, level]): Post => [...place(x, z), level]));
    }
    const solids = solidsOf(item.scene, item.homes);
    // A truck parked in a village nobody came near does not stand for its buildings.
    if (solids.length > 0 && !vehicleOf(item.scene ?? '')) built++;
    add(solids, item.x, item.z, item.turn, 1, toneFor(item.scene));
    add(insideOf(item.scene, item.homes), item.x, item.z, item.turn, 1, WOOD, inside);
  }

  const streets: number[] = [];
  const village = items.find((i) => i.object_uuid === id);
  const layout = village?.layout ? KIT.layouts[village.layout] : undefined;
  if (village && layout) {
    const place = around(village.x, village.z, village.turn);
    // Paths first: a road crosses over them.
    for (const kind of ['path', 'road'] as const) {
      for (const road of layout.roads.filter((r) => r.kind === kind)) {
        ribbon(streets, moved(road.points, place), road.width, TONES[kind]);
      }
    }
    for (const fence of layout.fences) add(panels(fence), village.x, village.z, village.turn, 1);
    if (built === 0) {
      for (const {
        scene,
        at: [x = 0, z = 0, turn = 0],
        homes,
      } of layout.items) {
        const [px, pz] = place(x, z);
        add(solidsOf(scene, homes), px, pz, turn + village.turn, PLANNED, toneFor(scene));
      }
    }
  }
  return {
    id,
    at,
    ...(village?.layout && layout
      ? {
          village: {
            layout: village.layout,
            crowd: village.crowd,
            alarm: village.alarm,
            x: village.x,
            z: village.z,
            turn: village.turn,
          },
        }
      : {}),
    rocks: picked,
    seated,
    posts,
    depths,
    floor,
    ...(depths.length
      ? {
          // Whoever is underground in a mine is on the level nearest their depth.
          below: (up: number) =>
            levelHeight(
              depths.reduce(
                (best, d, i) => (Math.abs(d + up) < Math.abs((depths[best] ?? 0) + up) ? i : best),
                0,
              ),
              floor,
            ),
        }
      : {}),
    solids: packed(lists),
    inside: packed(inside),
    streets: new Float32Array(streets),
  };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);

function moved(points: readonly number[], place: (x: number, z: number) => [number, number]) {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < points.length; i += 2)
    out.push(place(points[i] ?? 0, points[i + 1] ?? 0));
  return out;
}

/** A fence, one thin panel from post to post. */
function panels({ height, points }: Layout['fences'][number]): Solid[] {
  return moved(points, (x, z) => [x, z]).flatMap(([x, z], i, all) => {
    const next = all[i + 1];
    if (!next) return [];
    const [dx, dz] = [next[0] - x, next[1] - z];
    const middle = [x + dx / 2, height / 2, z + dz / 2] as const;
    const size = [Math.hypot(dx, dz), height, FENCE_WIDTH] as const;
    return [{ shape: 'box', tone: FENCE_TONE, matrix: upright(middle, size, Math.atan2(-dz, dx)) }];
  });
}

/** Adds a road as triangles, its bends closed: each point is widened along the mean of its sides. */
function ribbon(out: number[], points: readonly [number, number][], width: number, tone: number) {
  const sides = points.map((point, i) => {
    const before = points[i - 1] ?? point;
    const after = points[i + 1] ?? point;
    const [dx, dz] = [after[0] - before[0], after[1] - before[1]];
    const length = Math.hypot(dx, dz) || 1;
    const [ox, oz] = [((-dz / length) * width) / 2, ((dx / length) * width) / 2];
    return [
      [point[0] + ox, point[1] + oz, tone],
      [point[0] - ox, point[1] - oz, tone],
    ] as const;
  });
  sides.forEach(([left, right], i) => {
    const next = sides[i + 1];
    if (next) out.push(...left, ...right, ...next[0], ...next[0], ...right, ...next[1]);
  });
}
