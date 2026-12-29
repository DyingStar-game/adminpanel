import type { Standing, V } from '@dyingstar-admin/schemas';
import { KIT, SHAPES, solidsOf, upright, type Layout, type Shape, type Solid } from './kit';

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
  /** Its streets as lines (east, south, by turns), with their width: where people walk. */
  walks: { points: readonly [number, number][]; width: number }[];
  /** Triangles of its streets, `STREET_FLOATS` a corner. */
  streets: Float32Array;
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

export function buildTown(id: string, at: V, items: readonly Standing[]): Town {
  const lists: Record<Shape, number[]> = { box: [], cylinder: [], cone: [], gable: [] };
  const add = (
    solids: readonly Solid[],
    x: number,
    z: number,
    turn: number,
    there: number,
    use = BARE,
  ) => {
    const place = around(x, z, turn);
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    for (const { shape, tone, matrix: m } of solids) {
      const paint = rgb(tone === BARE ? use : tone);
      const list = lists[shape];
      for (const i of [0, 3, 6]) {
        const [a = 0, b = 0, c = 0] = m.slice(i, i + 3);
        list.push(a * cos + c * sin, b, -a * sin + c * cos);
      }
      const [px, pz] = place(m[9] ?? 0, m[11] ?? 0);
      list.push(px, m[10] ?? 0, pz, ...paint, there);
    }
  };

  // The ground is drawn flat: everything stands on it, whatever its height in the game.
  let built = 0;
  for (const item of items) {
    const solids = solidsOf(item.scene, item.homes);
    if (solids.length > 0) built++;
    add(solids, item.x, item.z, item.turn, 1, toneFor(item.scene));
  }

  const streets: number[] = [];
  const walks: Town['walks'] = [];
  const village = items.find((i) => i.object_uuid === id);
  const layout = village?.layout ? KIT.layouts[village.layout] : undefined;
  if (village && layout) {
    const place = around(village.x, village.z, village.turn);
    // Paths first: a road crosses over them.
    for (const kind of ['path', 'road'] as const) {
      for (const road of layout.roads.filter((r) => r.kind === kind)) {
        const points = moved(road.points, place);
        ribbon(streets, points, road.width, TONES[kind]);
        walks.push({ points, width: road.width });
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
    walks,
    solids: Object.fromEntries(
      SHAPES.map((shape) => [shape, new Float32Array(lists[shape])]),
    ) as Record<Shape, Float32Array>,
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
