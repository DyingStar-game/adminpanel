import { expect, it } from 'vitest';
import { veilOf } from './drawWeather';

const range = { low: -40, high: 60 };
const air = { dust: 0, rain: 0, temperature: 10 };

it('leaves a clear sky alone, and never hides the ground', () => {
  expect(veilOf('weather', air, range)[3]).toBe(0);
  const storm = veilOf('weather', { ...air, dust: 50, rain: 50 }, range);
  expect(storm[3]).toBeGreaterThan(150);
  expect(storm[3]).toBeLessThan(240);
});

it('is sand for dust, slate for rain, blue to red for the cold and the heat', () => {
  const [dr, , db] = veilOf('weather', { ...air, dust: 3 }, range);
  const [rr, , rb] = veilOf('weather', { ...air, rain: 6 }, range);
  expect(dr).toBeGreaterThan(db);
  expect(rb).toBeGreaterThan(rr);
  const [cold] = veilOf('temperature', { ...air, temperature: -60 }, range);
  const [hot] = veilOf('temperature', { ...air, temperature: 90 }, range);
  expect(hot).toBeGreaterThan(cold);
});
