import type { VillageForecast, VillageLever } from '@dyingstar-admin/contracts/universesimulator';

/** What a village becomes, tried settings beside today's (ADR 0035; the simulator's ADR 0024). */
export type Forecast = VillageForecast;
export type ForecastPoint = Forecast['current'][number];

export type Unit = 'credits' | 'share' | 'days' | 'hours';

export interface Lever {
  key: VillageLever;
  unit: Unit;
  /** The end of the slider; a value already past it moves it. */
  max: number;
  step: number;
  /** Shown at once; the others are one click away. */
  main?: true;
}

/** The sliders, in the order shown. A new setting of the simulator is one more entry. */
export const LEVERS: readonly Lever[] = [
  { key: 'pay_itinerant_day', unit: 'credits', max: 200, step: 5, main: true },
  { key: 'lodging_itinerant_night', unit: 'credits', max: 100, step: 1, main: true },
  { key: 'crowd_activity_floor', unit: 'share', max: 1, step: 0.05, main: true },
  { key: 'crowd_spend_share_day', unit: 'share', max: 1, step: 0.05, main: true },
  { key: 'pay_refugee_day', unit: 'credits', max: 200, step: 5 },
  { key: 'pay_refugee_coupon_share', unit: 'share', max: 1, step: 0.05 },
  { key: 'pay_worker_hour', unit: 'credits', max: 50, step: 1 },
  { key: 'pay_foreman_hour', unit: 'credits', max: 80, step: 1 },
  { key: 'pay_executive_day', unit: 'credits', max: 3000, step: 50 },
  { key: 'executive_import_share', unit: 'share', max: 1, step: 0.05 },
  { key: 'lodging_refugee_month', unit: 'credits', max: 3000, step: 50 },
  { key: 'lodging_resident_month', unit: 'credits', max: 5000, step: 50 },
  { key: 'work_hours_per_day', unit: 'hours', max: 24, step: 1 },
  { key: 'crowd_fund_days', unit: 'days', max: 90, step: 1 },
];

export const PERIODS = [3, 7, 30] as const;

/** What the sliders hold: only what differs from today. */
export interface Trial {
  settings: Partial<Record<VillageLever, number>>;
  /** Units a day, by resource. */
  deliveries: Record<string, number>;
}
export const NOTHING: Trial = { settings: {}, deliveries: {} };

/** The trial with one value changed; back to today's value, it is no longer part of it. */
export function changed<K extends string>(
  values: Partial<Record<K, number>>,
  key: K,
  value: number,
  today: number,
): Partial<Record<K, number>> {
  // An undefined value is left out of what is asked (JSON), as is one that was never moved.
  return { ...values, [key]: value === today ? undefined : value };
}

/** The top of a delivery slider: twice what the village burns, on a round step. */
export function deliveryScale(ratePerHour: number): { max: number; step: number } {
  const daily = Math.abs(ratePerHour) * 24;
  const step = Math.max(1, 10 ** Math.floor(Math.log10(Math.max(daily, 1) / 10)));
  return { max: Math.max(step, Math.ceil((daily * 2) / step) * step), step };
}

export type Curve =
  | { kind: 'fund' | 'activity' | 'hardship' | 'population' }
  | { kind: 'stock'; index: number; resourceId: string };

/** The curves worth drawing for a village: what it burns first, then its work, its money, its people. */
export function curvesOf(forecast: Forecast): Curve[] {
  const stocks = forecast.goods.map((g, index) => ({
    kind: 'stock' as const,
    index,
    resourceId: g.resourceId,
  }));
  return [
    ...stocks,
    ...(forecast.paid && stocks.length > 0 ? [{ kind: 'activity' as const }] : []),
    ...(forecast.paid ? [{ kind: 'fund' as const }, { kind: 'hardship' as const }] : []),
    { kind: 'population' as const },
  ];
}

export const valueOf = (point: ForecastPoint, curve: Curve): number =>
  curve.kind === 'stock' ? (point.stocks[curve.index] ?? 0) : point[curve.kind];

/** The point nearest to an hour (they are evenly spread, but for the last). */
export const pointAt = (points: ForecastPoint[], hour: number): ForecastPoint | undefined =>
  points.reduce<ForecastPoint | undefined>(
    (best, p) => (!best || Math.abs(p.hour - hour) < Math.abs(best.hour - hour) ? p : best),
    undefined,
  );

export type Outlook =
  | { kind: 'runsOut'; resourceId: string; hour: number; activity: number }
  | { kind: 'hardship'; share: number }
  | { kind: 'steady' };

/** Under this share, nobody would notice. */
const FELT = 0.02;

/** What matters most in the days to come: a good that runs out, then people who cannot pay their bed. */
export function outlook(forecast: Forecast): Outlook {
  const points = forecast.tried ?? forecast.current;
  const last = points.at(-1);
  const out = forecast.goods
    .flatMap((good, index) => {
      if (good.ratePerHour >= 0) return [];
      const dry = points.find((p) => (p.stocks[index] ?? 0) <= 0);
      return dry ? [{ resourceId: good.resourceId, hour: dry.hour }] : [];
    })
    .sort((a, b) => a.hour - b.hour)[0];
  if (out) return { kind: 'runsOut', ...out, activity: last?.activity ?? 1 };
  if (forecast.paid && last && last.hardship > FELT)
    return { kind: 'hardship', share: last.hardship };
  return { kind: 'steady' };
}
