import {
  cross,
  dot,
  normalize,
  type DustWall,
  type V,
  type WeatherGrid,
} from '@dyingstar-admin/schemas';

/** What the map shows of the sky. */
export const SKIES = ['weather', 'temperature'] as const;
export type SkyId = (typeof SKIES)[number];

export type Layer = 'windEast' | 'windNorth' | 'temperature' | 'dust' | 'rain';
export type Air = Record<Layer, number>;

/** One layer of the grid at a place, between the middles of its four cells. */
export function layerAt(grid: WeatherGrid, layer: Layer, lat: number, lon: number): number {
  const { columns, rows } = grid;
  const x = ((lon + 180) / 360) * columns - 0.5;
  const y = Math.min(rows - 1, Math.max(0, ((90 - lat) / 180) * rows - 0.5));
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const [kx, ky] = [x - left, y - top];
  const values = grid[layer];
  const cell = (row: number, column: number) =>
    values[Math.min(rows - 1, row) * columns + ((column + columns) % columns)] ?? 0;
  const above = cell(top, left) * (1 - kx) + cell(top, left + 1) * kx;
  const below = cell(top + 1, left) * (1 - kx) + cell(top + 1, left + 1) * kx;
  return above * (1 - ky) + below * ky;
}

export const airAt = (grid: WeatherGrid, lat: number, lon: number): Air => ({
  windEast: layerAt(grid, 'windEast', lat, lon),
  windNorth: layerAt(grid, 'windNorth', lat, lon),
  temperature: layerAt(grid, 'temperature', lat, lon),
  dust: layerAt(grid, 'dust', lat, lon),
  rain: layerAt(grid, 'rain', lat, lon),
});

const SIDES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
export type Side = (typeof SIDES)[number];
/** Where a wind comes from, as winds are named. */
export const windFrom = ({ windEast, windNorth }: Pick<Air, 'windEast' | 'windNorth'>): Side => {
  const turns = Math.atan2(-windEast, -windNorth) / (2 * Math.PI);
  return SIDES[(Math.round(turns * 8) + 8) % 8] ?? 'n';
};

/** What one would say looking up: the worst of it. */
export function skyOf({ dust, rain }: Pick<Air, 'dust' | 'rain'>) {
  if (dust >= 2) return 'storm';
  if (rain >= 4) return 'downpour';
  if (rain >= 0.3) return 'rain';
  return dust >= 0.4 ? 'hazy' : 'clear';
}

/** East and north on the ground at a place. */
export function groundAxes(at: V): { east: V; north: V } {
  const east = normalize(cross([0, 1, 0], at)) ?? ([1, 0, 0] as V);
  return { east, north: cross(at, east) };
}

/**
 * Seconds until the front of a wall reaches a place, below zero once past; null when the wall
 * passes beside it, or was born past it. `origin` is where the wall was born.
 */
export function wallReaches(
  wall: DustWall,
  origin: V,
  place: V,
  radius: number,
  now: number,
): number | null {
  const { east, north } = groundAxes(origin);
  const [x, y] = [dot(place, east) * radius, dot(place, north) * radius];
  const ahead = x * wall.east + y * wall.north;
  const beside = Math.abs(x * wall.north - y * wall.east);
  if (dot(origin, place) <= 0 || ahead < 0 || beside > wall.length / 2) return null;
  return ahead / wall.speed - (now - wall.bornAt);
}
