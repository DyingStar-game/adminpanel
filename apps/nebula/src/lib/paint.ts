import { PAINT_GRID, type TerrainPaint } from '@dyingstar-admin/schemas';
import rocks from './rocks.json';

type Rgb = [number, number, number];
const CATALOGUE: Record<string, string[]> = rocks.colors;
const MADE_OF: Record<string, string> = rocks.bodies;

const own = <T>(record: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(record, key) ? record[key] : undefined;
const channels = (hex: string): Rgb | null => {
  const n = /^#[0-9a-f]{6}$/i.test(hex) ? Number.parseInt(hex.slice(1), 16) : null;
  return n === null ? null : [n >> 16, (n >> 8) & 255, n & 255];
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb =>
  [0, 1, 2].map((i) => Math.round((a[i] ?? 0) * (1 - t) + (b[i] ?? 0) * t)) as Rgb;
const hexOf = (c: Rgb) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/** A rock from afar: halfway between its light and dark tints, as the game mottles it. */
function rockColor(name: string): Rgb | null {
  const [light, dark] = (own(CATALOGUE, name) ?? []).map(channels);
  return light && dark ? mix(light, dark, 0.5) : null;
}

/** The ground of a body where no zone says otherwise: its rock, else its colour on the star map. */
export function baseColor(model: string, mapColor: string): string {
  const rock = rockColor(own(MADE_OF, model) ?? '');
  return rock ? hexOf(rock) : mapColor;
}

/** How far zones lean towards the ground around them: signs stay the most vivid things. */
const CALM = 0.45;

/** The colour of a zone, calmed; null for one the game's catalogue does not know. */
export function zoneColor(zone: TerrainPaint['zones'][number], base: string): string | null {
  const color = (zone.rock && rockColor(zone.rock)) || (zone.color && channels(zone.color)) || null;
  return color && hexOf(mix(color, channels(base) ?? color, CALM));
}

/** Paints the ground of a tile over a square of `side` pixels, `u` to the right and `v` down. */
export function drawPaint(
  ctx: CanvasRenderingContext2D,
  side: number,
  { zones }: TerrainPaint,
  base: string,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, side, side);
  ctx.lineJoin = 'round';
  // Zones are cut along the tiles' edges, a hair short at places: a thin line closes the gap.
  ctx.lineWidth = 1.5;
  const k = side / PAINT_GRID;
  for (const zone of zones) {
    const color = zoneColor(zone, base);
    if (!color) continue;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    if (!zone.outline) {
      ctx.fillRect(0, 0, side, side);
      continue;
    }
    ctx.beginPath();
    for (let i = 0; i + 1 < zone.outline.length; i += 2) {
      ctx.lineTo((zone.outline[i] ?? 0) * k, (zone.outline[i + 1] ?? 0) * k);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
