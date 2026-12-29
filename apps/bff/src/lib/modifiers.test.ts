import { expect, it } from 'vitest';
import { PAINT_GRID, tileAt, type V } from '@dyingstar-admin/schemas';
import { openEnvelope, readModifiers, stack, type Zone } from './modifiers';
import { writeTile } from './modifiers.fixture';

const strings = ['rock_type', 'corundum_red', 'plateau', 'color_hex', '#a0744f', 'railway'];
/** On the equator, longitude 0. */
const tile = tileAt([1, 0, 0] as V, 1);
const read = (file: Uint8Array, roadLayout = 2) =>
  readModifiers(openEnvelope(file) ?? new Uint8Array(4), tile, { strings, roadLayout });

it('reads zones and roads among the other kinds', () => {
  const corners: [number, number][] = [
    [0, 0],
    [10_000_000, 0],
    [10_000_000, 0],
    [0, 10_000_000],
  ];
  const { zones, roads } = read(
    writeTile(
      [
        { covers: 1, rank: 4, props: [[0, 1]], corners },
        { covers: 0, rank: 2, props: [[3, 4]] },
        // Neither a rock nor a colour, then a line: nothing to paint.
        { covers: 0, rank: 1, props: [] },
        { covers: 1, rank: 1, props: [[0, 1]], corners: corners.slice(0, 2) },
      ],
      [
        { metres: 7.5, points: corners.slice(0, 2) },
        { metres: 4, type: 5, points: corners.slice(0, 2) },
      ],
    ),
  );
  expect(zones.map(({ outline, ...zone }) => [zone, outline?.length])).toEqual([
    [{ rock: 'corundum_red', color: null, rank: 4 }, 6],
    [{ rock: null, color: '#a0744f', rank: 2 }, undefined],
  ]);
  // The middle of the face that looks at longitude 0.
  expect(zones[0]?.outline?.slice(0, 2)).toEqual([PAINT_GRID / 2, PAINT_GRID / 2]);
  const line = zones[0]?.outline?.slice(0, 4);
  expect(roads).toEqual([
    { metres: 7.5, line, rail: false },
    { metres: 4, line, rail: true },
  ]);
});

it('refuses what is not a tile', () => {
  expect(openEnvelope(new TextEncoder().encode('<html>An error</html>'))).toBeNull();
  expect(openEnvelope(new Uint8Array(3))).toBeNull();
});

it('puts the lowest rank on top, and takes from above only what covers the tile', () => {
  const zone = (rock: string, rank: number, outline: number[] | null = null): Zone => ({
    ...{ rock, color: null },
    ...{ rank, outline },
  });
  const own = [zone('own', 5, [0, 0, 1, 0, 1, 1])];
  const above = [zone('top', 1), zone('under', 9), zone('beside', 0, [0, 0, 1, 0, 1, 1])];
  expect(stack(own, above).map((z) => z.rock)).toEqual(['under', 'own', 'top']);
});
