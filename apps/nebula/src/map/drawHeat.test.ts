import { expect, it } from 'vitest';
import { HEATS } from '~/lib/heat';
import { rampTable, tint } from './drawHeat';

it('goes from nothing to light, never darker on the way', () => {
  for (const id of HEATS) {
    const table = rampTable(id);
    expect(table[3]).toBe(0);
    const light = Array.from({ length: 256 }, (_, i) =>
      [0, 1, 2].reduce((sum, c) => sum + (table[i * 4 + c] ?? 0), 0),
    );
    // Rounding aside.
    for (let i = 1; i < 256; i++) expect(light[i]).toBeGreaterThanOrEqual((light[i - 1] ?? 0) - 2);
    expect(table[255 * 4 + 3]).toBeGreaterThan(200);
  }
});

it('leaves what is cold transparent', () => {
  const pixels = new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 255]);
  const table = rampTable('shortage');
  tint(pixels, table);
  expect([...pixels.slice(0, 4)].at(3)).toBe(0);
  expect([...pixels.slice(4)]).toEqual([...table.slice(255 * 4)]);
});
