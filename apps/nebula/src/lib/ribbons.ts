import {
  cross,
  normalize,
  PAINT_GRID,
  pointOf,
  type HealpixTile,
  type TerrainPaint,
  type V,
} from '@dyingstar-admin/schemas';

/** Per vertex: place from the origin, way across the road, and its half width with the side. */
export const RIBBON_STRIDE = 7;

/** The roads of a tile as strips of triangles laid on the ground, from an `origin` near them. */
export function ribbons(tile: HealpixTile, roads: TerrainPaint['roads'], origin: V) {
  const vertices: number[] = [];
  const corners: number[] = [];
  for (const { line, metres } of roads) {
    const points: V[] = [];
    for (let i = 0; i + 1 < line.length; i += 2) {
      points.push(pointOf(tile, (line[i] ?? 0) / PAINT_GRID, (line[i + 1] ?? 0) / PAINT_GRID));
    }
    points.forEach((p, i) => {
      // Across the way from the point before to the one after: bends stay closed.
      const before = points[i - 1] ?? p;
      const after = points[i + 1] ?? p;
      const along: V = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
      const across = normalize(cross(p, along)) ?? ([0, 0, 0] as V);
      const first = vertices.length / RIBBON_STRIDE;
      for (const side of [1, -1]) {
        vertices.push(p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]);
        vertices.push(...across, (side * metres) / 2);
      }
      if (i > 0) corners.push(first - 2, first - 1, first, first, first - 1, first + 1);
    });
  }
  // What the card can number; no tile of the game comes near.
  const most = 65_536;
  return {
    vertices: new Float32Array(vertices),
    corners: new Uint16Array(corners.filter((_, i) => (corners[i - (i % 3)] ?? 0) + 3 < most)),
  };
}
