import { directionOf, type V, type WeatherGrid } from '@dyingstar-admin/schemas';
import type { Sky } from '~/hooks/useWeather';
import type { Camera, Projection, Viewport } from '~/lib/camera';
import { groundAxes, layerAt, type SkyId } from '~/lib/weather';
import { INK } from './palette';

/** Matte colours, calmer than the buildings under them. */
const DUST = [205, 160, 104] as const;
const RAIN = [110, 146, 184] as const;
/** From the coldest to the hottest place of the body. */
export const TEMPERATURES = ['#4a74a8', '#cfc8b8', '#bf5f43'] as const;
const THERMAL = TEMPERATURES.map((hex) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)),
) as [number[], number[], number[]];

/** Weather is soft: one point for twelve pixels each way is plenty. */
const VEIL_PIXELS = 12;
/** Between two streaks of wind, in pixels, and how many at most. */
const STREAK_GAP = 58;
const MOST_STREAKS = 900;
const STREAK_LONGEST = 44;
/** Shades of streaks: one path each, however many there are. */
const SHADES = 4;
/** A wall's dust behind its front, in metres, and its share of hollow at the ends. */
const WALL_DEPTH = 4500;
const WALL_BOW = 0.12;
const WALL_BANDS = [1, 0.85, 0.7, 0.56, 0.43, 0.31, 0.2, 0.1];
const WALL_POINTS = 24;
const WALL_LEAST_PIXELS = 14;

export interface WeatherScene {
  sky: Sky;
  shown: SkyId;
  /** Named areas: storms, rain, highs and lows. */
  names: { at: V; text: string; radius: number; strong: boolean }[];
}

/** Colour and opacity of a point of the veil. */
export function veilOf(
  shown: SkyId,
  air: { dust: number; rain: number; temperature: number },
  range: { low: number; high: number },
): [number, number, number, number] {
  if (shown === 'temperature') {
    const t = Math.min(
      1,
      Math.max(0, (air.temperature - range.low) / (range.high - range.low || 1)),
    );
    const [a, b, k] =
      t < 0.5 ? [THERMAL[0], THERMAL[1], t * 2] : [THERMAL[1], THERMAL[2], t * 2 - 1];
    const mixed = [0, 1, 2].map((i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * k);
    return [mixed[0] ?? 0, mixed[1] ?? 0, mixed[2] ?? 0, 130];
  }
  const dust = 0.72 * (1 - Math.exp(-0.5 * Math.max(0, air.dust)));
  const rain = 0.55 * (1 - Math.exp(-0.3 * Math.max(0, air.rain)));
  const all = dust + rain;
  if (all < 0.004) return [0, 0, 0, 0];
  const mix = (i: 0 | 1 | 2) => (DUST[i] * dust + RAIN[i] * rain) / all;
  return [mix(0), mix(1), mix(2), 255 * (1 - (1 - dust) * (1 - rain))];
}

/** Coldest and hottest of a body. */
export const temperatureRange = ({ temperature }: WeatherGrid) => ({
  low: Math.min(...temperature),
  high: Math.max(...temperature),
});

/** A number that never changes for a lattice point, from 0 to 1. */
const scatter = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** Paints the weather over the ground; keeps its veil while neither it nor the view changes. */
export class WeatherPainter {
  private readonly canvas = document.createElement('canvas');
  private drawn: { sky: Sky; shown: SkyId; key: string } | null = null;

  /** `seconds` runs the wind; `now` is this computer's clock, for the walls. */
  paint(
    ctx: CanvasRenderingContext2D,
    view: Viewport,
    camera: Camera,
    projection: Projection,
    scene: WeatherScene,
    seconds: number,
    now: number,
    radius: number,
  ) {
    const { grid } = scene.sky;
    if (grid) {
      this.veil(ctx, view, camera, projection, scene, grid);
      this.wind(ctx, view, camera, projection, grid, seconds, radius);
    }
    this.walls(ctx, projection, scene.sky, now, radius, camera.metresPerPixel);
    this.names(ctx, view, projection, scene, camera.metresPerPixel);
  }

  private veil(
    target: CanvasRenderingContext2D,
    view: Viewport,
    camera: Camera,
    projection: Projection,
    { sky, shown }: WeatherScene,
    grid: WeatherGrid,
  ) {
    const { lat, lon, metresPerPixel, heading } = camera;
    const key = [view.width, view.height, lat, lon, metresPerPixel, heading].join('/');
    const [width, height] = [view.width, view.height].map(
      (n) => Math.ceil(n / VEIL_PIXELS) + 1,
    ) as [number, number];
    if (this.drawn?.sky !== sky || this.drawn.key !== key || this.drawn.shown !== shown) {
      this.canvas.width = width;
      this.canvas.height = height;
      const ctx = this.canvas.getContext('2d');
      if (!ctx) return;
      const image = ctx.createImageData(width, height);
      const range = temperatureRange(grid);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const at = projection.toGround(x * VEIL_PIXELS, y * VEIL_PIXELS);
          if (!at) continue;
          const read = (layer: 'dust' | 'rain' | 'temperature') =>
            layerAt(grid, layer, at.lat, at.lon);
          const air =
            shown === 'temperature'
              ? { temperature: read('temperature'), dust: 0, rain: 0 }
              : { temperature: 0, dust: read('dust'), rain: read('rain') };
          image.data.set(veilOf(shown, air, range), (y * width + x) * 4);
        }
      }
      ctx.putImageData(image, 0, 0);
      this.drawn = { sky, shown, key };
    }
    target.save();
    // The globe's edge stays sharp under a soft veil.
    if (projection.globe < view.width) {
      target.beginPath();
      target.arc(projection.cx, projection.cy, projection.globe, 0, Math.PI * 2);
      target.clip();
    }
    target.imageSmoothingEnabled = true;
    target.drawImage(
      this.canvas,
      -VEIL_PIXELS / 2,
      -VEIL_PIXELS / 2,
      width * VEIL_PIXELS,
      height * VEIL_PIXELS,
    );
    target.restore();
  }

  /** Short streaks carried by the wind, each around a point of the ground: they never swim. */
  private wind(
    ctx: CanvasRenderingContext2D,
    view: Viewport,
    { lat, lon, metresPerPixel }: Camera,
    projection: Projection,
    grid: WeatherGrid,
    seconds: number,
    radius: number,
  ) {
    const degrees = (pixels: number) => ((pixels * metresPerPixel) / radius) * (180 / Math.PI);
    // Halved step by step, so that points stay where they are while one zooms.
    const step = 180 / 2 ** Math.max(2, Math.floor(Math.log2(180 / degrees(STREAK_GAP))));
    // Leaning, the ground goes further than the screen is high.
    const reach = degrees(Math.hypot(view.width, view.height) / 2) * 1.3;
    const paths = Array.from({ length: SHADES }, () => new Path2D());
    let count = 0;
    const first = Math.ceil(Math.max(-88, lat - reach) / step);
    const last = Math.floor(Math.min(88, lat + reach) / step);
    for (let row = first; row <= last; row++) {
      const narrow = Math.max(0.03, Math.cos((row * step * Math.PI) / 180));
      const across = 360 / Math.max(1, Math.round((360 * narrow) / step));
      const wide = Math.min(180, reach / narrow);
      for (let i = Math.ceil((lon - wide) / across); i * across < lon + wide; i++) {
        const seed = scatter(row, i);
        const at = { lat: (row + seed - 0.5) * step, lon: (i + scatter(i, row) - 0.5) * across };
        const place = directionOf(at.lat, at.lon);
        const p = projection.toScreen(place);
        if (!p.front || p.x < -50 || p.y < -50 || p.x > view.width + 50 || p.y > view.height + 50) {
          continue;
        }
        if (++count > MOST_STREAKS) break;
        const wrapped = ((((at.lon + 180) % 360) + 360) % 360) - 180;
        const u = layerAt(grid, 'windEast', at.lat, wrapped);
        const v = layerAt(grid, 'windNorth', at.lat, wrapped);
        const speed = Math.hypot(u, v);
        if (speed < 0.5) continue;
        const { east, north } = groundAxes(place);
        const life = (seed * 7 + seconds * (0.16 + speed * 0.012)) % 1;
        const length = Math.min(STREAK_LONGEST, 8 + speed * 1.8);
        const point = (pixels: number) => {
          const k = (pixels * metresPerPixel) / radius / speed;
          return projection.toScreen([
            place[0] + (east[0] * u + north[0] * v) * k,
            place[1] + (east[1] * u + north[1] * v) * k,
            place[2] + (east[2] * u + north[2] * v) * k,
          ]);
        };
        const head = (life - 0.5) * length * 1.6;
        const [from, to] = [point(head - length / 2), point(head + length / 2)];
        const shade = Math.floor(Math.sin(life * Math.PI) * SHADES);
        const path = paths[Math.min(SHADES - 1, shade)];
        path?.moveTo(from.x, from.y);
        path?.lineTo(to.x, to.y);
      }
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK.text;
    paths.forEach((path, i) => {
      ctx.globalAlpha = 0.05 + (0.3 * i) / (SHADES - 1);
      ctx.stroke(path);
    });
    ctx.globalAlpha = 1;
  }

  private walls(
    ctx: CanvasRenderingContext2D,
    { toScreen }: Projection,
    { walls, late }: Sky,
    now: number,
    radius: number,
    metresPerPixel: number,
  ) {
    for (const wall of walls) {
      const age = now + late - wall.bornAt;
      if (age < 0 || now + late > wall.diesAt) continue;
      const { east, north } = groundAxes(wall.origin);
      const half = Math.max(wall.length / 2, WALL_LEAST_PIXELS * metresPerPixel);
      const depth = Math.max(WALL_DEPTH, (WALL_LEAST_PIXELS / 2) * metresPerPixel);
      /** A point of the wall: along its front, and behind it. */
      const at = (along: number, behind: number) => {
        const ahead = wall.speed * age - WALL_BOW * half * along * along - behind;
        const e = (wall.east * ahead + wall.north * along * half) / radius;
        const n = (wall.north * ahead - wall.east * along * half) / radius;
        const o = wall.origin;
        return toScreen([
          o[0] + east[0] * e + north[0] * n,
          o[1] + east[1] * e + north[1] * n,
          o[2] + east[2] * e + north[2] * n,
        ]);
      };
      if (!at(0, 0).front) continue;
      const along = Array.from({ length: WALL_POINTS + 1 }, (_, i) => (i / WALL_POINTS) * 2 - 1);
      ctx.fillStyle = `rgb(${DUST.join(' ')})`;
      // Thick at the front, thinning behind.
      for (const share of WALL_BANDS) {
        ctx.globalAlpha = 0.13;
        ctx.beginPath();
        for (const a of along) {
          const p = at(a, 0);
          ctx.lineTo(p.x, p.y);
        }
        for (const a of [...along].reverse()) {
          // The ends are frayed: less dust there.
          const p = at(a, depth * share * (1 - 0.7 * a * a));
          ctx.lineTo(p.x, p.y);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#f0d3a2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const a of along) {
        const p = at(a, 0);
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  private names(
    ctx: CanvasRenderingContext2D,
    view: Viewport,
    { toScreen }: Projection,
    { names }: WeatherScene,
    metresPerPixel: number,
  ) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const { at, text, radius, strong } of names) {
      const size = radius / metresPerPixel;
      // Too small it would be clutter; too wide, one is inside it and the legend says so.
      if (size < 26 || size > view.width) continue;
      const p = toScreen(at);
      if (!p.front || p.x < 0 || p.y < 0 || p.x > view.width || p.y > view.height) continue;
      ctx.font = `${strong ? 600 : 500} ${strong ? 14 : 12}px Poppins, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK.halo;
      ctx.strokeText(text, p.x, p.y);
      ctx.fillStyle = strong ? '#f0d3a2' : INK.soft;
      ctx.fillText(text, p.x, p.y);
    }
  }
}
