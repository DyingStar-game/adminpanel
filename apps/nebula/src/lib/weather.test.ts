import { expect, it } from 'vitest';
import { directionOf, type DustWall, type WeatherGrid } from '@dyingstar-admin/schemas';
import { layerAt, skyOf, wallReaches, windFrom } from './weather';

const flat = [0, 0, 0, 0, 0, 0, 0, 0];
const grid: WeatherGrid = {
  columns: 4,
  rows: 2,
  windEast: flat,
  windNorth: flat,
  temperature: [0, 10, 20, 30, 0, 10, 20, 30],
  dust: flat,
  rain: flat,
};

it('reads between the cells, and around the globe', () => {
  expect(layerAt(grid, 'temperature', 45, -45)).toBe(10);
  expect(layerAt(grid, 'temperature', 0, 0)).toBe(15);
  // Between the last column and the first.
  expect(layerAt(grid, 'temperature', 0, 180)).toBe(15);
  expect(layerAt(grid, 'temperature', 90, -135)).toBe(0);
});

it('names a wind by where it comes from, and the sky by its worst', () => {
  expect(windFrom({ windEast: 5, windNorth: 0 })).toBe('w');
  expect(windFrom({ windEast: -3, windNorth: -3 })).toBe('ne');
  expect(windFrom({ windEast: 0, windNorth: 9 })).toBe('s');
  expect(skyOf({ dust: 0, rain: 0 })).toBe('clear');
  expect(skyOf({ dust: 5, rain: 1 })).toBe('storm');
  expect(skyOf({ dust: 0.5, rain: 0 })).toBe('hazy');
});

it('tells when a wall reaches a place, and that it misses another', () => {
  const RADIUS = 6e6;
  const wall: DustWall = {
    id: 'w',
    lat: 0,
    lon: 0,
    east: 0,
    north: 1,
    speed: 15,
    length: 20_000,
    height: 1500,
    bornAt: 100,
    diesAt: 1000,
  };
  const origin = directionOf(0, 0);
  const degrees = (metres: number) => (metres / RADIUS) * (180 / Math.PI);
  const village = directionOf(degrees(2700), 0);
  expect(wallReaches(wall, origin, village, RADIUS, 100)).toBeCloseTo(180, 2);
  expect(wallReaches(wall, origin, village, RADIUS, 400)).toBeCloseTo(-120, 2);
  expect(wallReaches(wall, origin, directionOf(0, degrees(12_000)), RADIUS, 100)).toBeNull();
});
