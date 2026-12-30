import type { V } from '@dyingstar-admin/schemas';
import type { Heat, HeatId } from '~/lib/heat';
import type { Camera, Projection, Viewport } from '~/lib/camera';

/** One hue each, from dark to light: the lighter, the more. */
export const RAMPS: Record<HeatId, readonly [string, string, string]> = {
  shortage: ['#7f1d1d', '#ef4444', '#fed7aa'],
  price: ['#581c87', '#d946ef', '#fae8ff'],
  transport: ['#164e63', '#06b6d4', '#cffafe'],
};

const channels = (hex: string) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** Colour and opacity for each of the 256 levels of heat. */
export function rampTable(id: HeatId): Uint8ClampedArray {
  const [low, middle, high] = RAMPS[id].map(channels) as [V, V, V];
  const table = new Uint8ClampedArray(256 * 4);
  for (let level = 0; level < 256; level++) {
    const t = level / 255;
    const [a, b, k] = t < 0.5 ? [low, middle, t * 2] : [middle, high, t * 2 - 1];
    for (const i of [0, 1, 2] as const) table[level * 4 + i] = a[i] + (b[i] - a[i]) * k;
    // Cold is not drawn, and the ground stays in sight under the hottest.
    table[level * 4 + 3] = 215 * Math.min(1, t * 2.2);
  }
  return table;
}

/** Turns heat, kept as opacity, into colours. */
export function tint(pixels: Uint8ClampedArray, table: Uint8ClampedArray) {
  for (let i = 0; i < pixels.length; i += 4) {
    const level = (pixels[i + 3] ?? 0) * 4;
    for (let c = 0; c < 4; c++) pixels[i + c] = table[level + c] ?? 0;
  }
}

/** Heat is a blur: a quarter of the screen's points is enough, and sixteen times less work. */
const SCALE = 0.25;
const REACH_METRES = 9000;
const REACH_PIXELS: readonly [number, number] = [30, 130];
const SPRITE = 64;
/** Alone, the hottest place stays halfway: neighbours in trouble together go higher. */
const ALONE = 0.42;

/** Paints heat under the signs; keeps its drawing as long as neither it nor the view changes. */
export class HeatPainter {
  private readonly canvas = document.createElement('canvas');
  private readonly sprite = document.createElement('canvas');
  private readonly tables = new Map<HeatId, Uint8ClampedArray>();
  private drawn: { heat: Heat; key: string } | null = null;

  paint(
    target: CanvasRenderingContext2D,
    view: Viewport,
    camera: Camera,
    projection: Projection,
    heat: Heat,
  ) {
    const key = [view.width, view.height, camera.lat, camera.lon, camera.metresPerPixel].join('/');
    if (this.drawn?.heat !== heat || this.drawn.key !== key) {
      if (!this.redraw(view, camera, projection, heat)) return;
      this.drawn = { heat, key };
    }
    target.imageSmoothingEnabled = true;
    target.drawImage(this.canvas, 0, 0, view.width, view.height);
  }

  private redraw(view: Viewport, camera: Camera, { toScreen }: Projection, heat: Heat): boolean {
    const width = Math.max(1, Math.ceil(view.width * SCALE));
    const height = Math.max(1, Math.ceil(view.height * SCALE));
    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    const blot = this.blot();
    if (!ctx || !blot) return false;
    const reach =
      SCALE *
      Math.min(REACH_PIXELS[1], Math.max(REACH_PIXELS[0], REACH_METRES / camera.metresPerPixel));
    // Opacity gathers where places are close, slower and slower: that is the heat. Painted one over
    // the other rather than summed, fifty villages do not all read as the same maximum.
    for (const { at, weight } of heat.spots) {
      const p = toScreen(at);
      const x = p.x * SCALE;
      const y = p.y * SCALE;
      if (!p.front || x < -reach || y < -reach || x > width + reach || y > height + reach) continue;
      ctx.globalAlpha = weight * ALONE;
      ctx.drawImage(blot, x - reach, y - reach, reach * 2, reach * 2);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#000';
    for (const { from, to, weight } of heat.lines) {
      const a = toScreen(from);
      const b = toScreen(to);
      if (!a.front || !b.front) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * SCALE, a.y * SCALE);
      ctx.lineTo(b.x * SCALE, b.y * SCALE);
      // Thinner and thinner strokes, one over the other: soft edges, warm in the middle.
      for (const share of [1, 0.6, 0.3]) {
        ctx.globalAlpha = (weight * ALONE) / 3;
        ctx.lineWidth = Math.max(1, reach * 0.7 * share);
        ctx.stroke();
      }
    }
    const image = ctx.getImageData(0, 0, width, height);
    tint(image.data, this.table(heat.id));
    ctx.putImageData(image, 0, 0);
    return true;
  }

  private table(id: HeatId): Uint8ClampedArray {
    const table = this.tables.get(id) ?? rampTable(id);
    this.tables.set(id, table);
    return table;
  }

  /** A soft round spot, drawn once and stamped for each place. */
  private blot(): HTMLCanvasElement | null {
    if (this.sprite.width === SPRITE) return this.sprite;
    this.sprite.width = SPRITE;
    this.sprite.height = SPRITE;
    const ctx = this.sprite.getContext('2d');
    if (!ctx) return null;
    const half = SPRITE / 2;
    const soft = ctx.createRadialGradient(half, half, 0, half, half, half);
    soft.addColorStop(0, 'rgba(0, 0, 0, 1)');
    soft.addColorStop(0.45, 'rgba(0, 0, 0, 0.5)');
    soft.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = soft;
    ctx.fillRect(0, 0, SPRITE, SPRITE);
    return this.sprite;
  }
}
