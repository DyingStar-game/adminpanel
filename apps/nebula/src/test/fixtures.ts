import type { SimulationResource } from '@dyingstar-admin/contracts/universesimulator';
import type { Body } from '~/lib/bodies';
import type { Forecast, ForecastPoint } from '~/lib/forecast';
import type { Eventful } from '~/hooks/useEvents';
import { clockOf } from '~/lib/sky';
import type { EventKind, Happening } from '~/lib/events';
import type { Past } from '~/lib/past';
import type { Mark, Network, NetworkVillage } from '~/lib/marks';

type Stock = NetworkVillage['stocks'][number];

export const stock = (over: Partial<Stock> = {}): Stock => ({
  resourceId: 'ore',
  quantity: 100,
  held: 0,
  available: 100,
  minThreshold: 50,
  targetLevel: 200,
  netFlowPerHour: 0,
  autonomyHours: null,
  ...over,
});

export const village = (id: string, stocks: Stock[] = [], population = 400) =>
  ({ id, name: id, population, radiusM: 500, stocks, warehouses: [] }) as unknown as NetworkVillage;

export const network = (over: Partial<Network> = {}) =>
  ({ villages: [], routes: [], activeLegs: [], positions: [], ...over }) as unknown as Network;

export const resource = (
  code: string,
  over: Partial<SimulationResource> = {},
): SimulationResource => ({
  id: code,
  code,
  name: code,
  category: 'material',
  unit: 'kg',
  inventoryGoodType: code,
  massPerUnitKg: 1,
  basePrice: 1,
  ...over,
});

export const mark = (over: Partial<Mark> = {}): Mark => ({
  id: 'a',
  kind: 'village',
  objectType: 'poi_village',
  name: 'a',
  at: [1, 0, 0],
  ...over,
});

export const body = (over: Partial<Body> = {}): Body => ({
  id: 'planet',
  name: 'Sandbox',
  model: 'tarsis_3',
  star: false,
  parentId: null,
  radius: 6e6,
  color: '#c48a5c',
  position: [1e9, 0, 0],
  axis: [0, 1, 0],
  rotation: null,
  ...over,
});

/** A 2D context that draws nowhere and keeps the texts written. */
export function fakeContext() {
  const texts: string[] = [];
  const known: Record<string, unknown> = {
    measureText: (text: string) => ({ width: text.length * 7 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    fillText: (text: string) => texts.push(text),
  };
  const context = new Proxy(known, {
    get: (target, key: string) => target[key] ?? (() => {}),
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  return { context, texts };
}

export const forecastPoint = (hour: number, over: Partial<ForecastPoint> = {}): ForecastPoint => ({
  hour,
  population: 250,
  fund: 1000,
  activity: 1,
  hardship: 0,
  stocks: [],
  ...over,
});

export const forecast = (over: Partial<Forecast> = {}): Forecast => ({
  villageId: 'a',
  days: 7,
  paid: true,
  levers: {},
  goods: [],
  current: [forecastPoint(0), forecastPoint(1)],
  tried: null,
  ...over,
});

/** Three instants, two hours apart, of villages and what they held of `ore`. */
export const past = (held: Record<string, (number | null)[]>, over: Partial<Past> = {}): Past => ({
  stepMinutes: 120,
  times: ['2026-12-29T10:00:00Z', '2026-12-29T12:00:00Z', '2026-12-29T14:00:00Z'],
  villages: Object.entries(held).map(([villageId, available]) => ({
    villageId,
    population: [null, 300, 400],
    stocks: [{ resourceId: 'ore', available }],
  })),
  ...over,
});

export const eventKind = (id: string, over: Partial<EventKind> = {}): EventKind => ({
  id,
  family: 'security',
  name: { en: id, fr: id },
  foreseen: true,
  plan: null,
  ...over,
});
/** How a kind is planned: by anyone, at once, however close to another. */
export const planOf = (over: Partial<NonNullable<EventKind['plan']>> = {}) => ({
  allowed: true,
  ahead: 0,
  apart: 0,
  farthest: 9e6,
  villageHour: null,
  effect: { en: 'They come.', fr: '' },
  stoppable: false,
  ...over,
});
export const INSPECTION = eventKind('Inspection');
export const CONVOY = eventKind('Convoy', { family: 'people' });
export const BREAKDOWN = eventKind('Breakdown', { family: 'technical', foreseen: false });

export const happening = (over: Partial<Happening> = {}): Happening => ({
  id: 'e',
  kind: INSPECTION,
  villageId: 'a',
  village: 'M0001',
  from: 0,
  to: null,
  subject: null,
  planned: null,
  run: null,
  ...over,
});

export const eventful = (over: Partial<Eventful> = {}): Eventful => ({
  kinds: [INSPECTION, CONVOY, BREAKDOWN],
  events: [],
  now: 0,
  failed: false,
  clock: clockOf(body(), new Map()),
  ...over,
});
