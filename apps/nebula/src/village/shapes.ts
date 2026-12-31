import type { Shape } from './kit';

/** Corners of a unit shape: place then normal, three by three. */
export const CORNER_FLOATS = 6;
const SIDES = 12;

type P = readonly [number, number, number];

/** A flat face with a common normal, as a fan of triangles. */
function face(out: number[], points: readonly P[]) {
  const [a, b, c] = points as [P, P, P];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const length = Math.hypot(...normal) || 1;
  for (let i = 1; i + 1 < points.length; i++) {
    for (const p of [a, points[i] as P, points[i + 1] as P]) {
      out.push(...p, ...normal.map((n) => n / length));
    }
  }
}

/** A flat outline raised from bottom to top, its lid narrowed by `top` (0 is a point). */
function raised(outline: readonly (readonly [number, number])[], top: number): number[] {
  const out: number[] = [];
  outline.forEach(([x, z], i) => {
    const [nx, nz] = outline[(i + 1) % outline.length] as readonly [number, number];
    const base: P[] = [
      [x, -0.5, z],
      [nx, -0.5, nz],
    ];
    face(
      out,
      top > 0
        ? [...base, [nx * top, 0.5, nz * top], [x * top, 0.5, z * top]]
        : [...base, [0, 0.5, 0]],
    );
  });
  if (top > 0)
    face(
      out,
      outline.map(([x, z]) => [x * top, 0.5, z * top] as const),
    );
  return out;
}

/** Rings of a round thing from its foot up: height, then how wide. */
const ROCK = [
  [-0.5, 0.42],
  [-0.12, 0.5],
  [0.26, 0.36],
  [0.5, 0.14],
] as const;
/**
 * Someone, looking to +z, as six blocks: their middle, then their size. The shader dresses them by
 * height and swings what hangs from hips and shoulders (`townPainter.ts`).
 */
const PERSON = [
  [-0.15, -0.27, 0, 0.24, 0.46, 0.3],
  [0.15, -0.27, 0, 0.24, 0.46, 0.3],
  [0, 0.14, 0, 0.62, 0.36, 0.38],
  [-0.41, 0.12, 0, 0.17, 0.38, 0.24],
  [0.41, 0.12, 0, 0.17, 0.38, 0.24],
  [0, 0.42, 0, 0.42, 0.16, 0.42],
] as const;

function person(): Float32Array {
  const block = cornersOf('box');
  const out: number[] = [];
  for (const [x, y, z, width, height, depth] of PERSON) {
    for (let i = 0; i < block.length; i += CORNER_FLOATS) {
      const [a = 0, b = 0, c = 0, ...facing] = block.subarray(i, i + CORNER_FLOATS);
      out.push(x + a * width, y + b * height, z + c * depth, ...facing);
    }
  }
  return new Float32Array(out);
}

/** A round thing from its rings; `uneven` says how far a corner leaves its ring. */
function turned(rings: readonly (readonly [number, number])[], sides: number, uneven = 0) {
  const out: number[] = [];
  const corner = (ring: number, side: number): P => {
    const [y, wide] = rings[ring] as readonly [number, number];
    const angle = (-side / sides) * Math.PI * 2;
    const reach = wide * (1 - uneven * (0.5 + 0.5 * Math.sin((side % sides) * 2.4 + ring * 1.9)));
    return [Math.cos(angle) * reach, y, Math.sin(angle) * reach];
  };
  const around = Array.from({ length: sides }, (_, side) => side);
  for (let ring = 0; ring + 1 < rings.length; ring++)
    for (const side of around) {
      const [a, b] = [corner(ring, side), corner(ring, side + 1)];
      const [c, d] = [corner(ring + 1, side + 1), corner(ring + 1, side)];
      face(out, [a, b, c]);
      face(out, [a, c, d]);
    }
  face(
    out,
    around.map((side) => corner(rings.length - 1, side)),
  );
  return new Float32Array(out);
}

/** Seen from above, nothing has a floor. Outlines turn so that faces look outwards. */
export function cornersOf(shape: Shape): Float32Array {
  const circle = Array.from({ length: SIDES }, (_, i) => {
    const angle = (-i / SIDES) * Math.PI * 2;
    return [Math.cos(angle) / 2, Math.sin(angle) / 2] as const;
  });
  const square = [
    [-0.5, 0.5],
    [0.5, 0.5],
    [0.5, -0.5],
    [-0.5, -0.5],
  ] as const;
  if (shape === 'rock') return turned(ROCK, 7, 0.3);
  if (shape === 'person') return person();
  if (shape === 'box') return new Float32Array(raised(square, 1));
  if (shape === 'cylinder') return new Float32Array(raised(circle, 1));
  if (shape === 'cone') return new Float32Array(raised(circle, 0));
  // A roof: its ridge runs from front to back.
  const [front, back] = [0.5, -0.5];
  const out: number[] = [];
  face(out, [
    [-0.5, -0.5, front],
    [0.5, -0.5, front],
    [0, 0.5, front],
  ]);
  face(out, [
    [0.5, -0.5, back],
    [-0.5, -0.5, back],
    [0, 0.5, back],
  ]);
  face(out, [
    [0.5, -0.5, front],
    [0.5, -0.5, back],
    [0, 0.5, back],
    [0, 0.5, front],
  ]);
  face(out, [
    [-0.5, -0.5, back],
    [-0.5, -0.5, front],
    [0, 0.5, front],
    [0, 0.5, back],
  ]);
  return new Float32Array(out);
}
