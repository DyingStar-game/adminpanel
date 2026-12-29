import { expect, it } from 'vitest';
import { factsOf } from './facts';
import { readable } from './words';

it('tells a rock by what it holds, its weight and its cracks', () => {
  const rock = {
    mineral_id: 'gold',
    weight: 1926.8,
    fractures: [{ fractured: true }, { fractured: false }],
  };
  expect(factsOf('miningrock', rock, 'en')).toEqual({
    mineral: 'gold',
    figures: [
      { label: 'facts.mass', value: '1.9 t' },
      { label: 'facts.fractures', value: '1 / 2' },
    ],
  });
});

it('gives the figures the game wrote, and only those', () => {
  const truck = { speed: -12.4, cargo_mass: 'broken', odometer_km: 30 };
  expect(factsOf('vehicle', truck, 'en').figures.map((f) => f.value)).toEqual(['12 km/h', '30 km']);
  expect(factsOf('crate_container', { content: { purity: 0.3 } }, 'en').figures).toEqual([
    { label: 'facts.purity', value: '30%' },
  ]);
  expect(factsOf('miningzone', { richness: 0.29 }, 'en').figures[0]?.value).toBe('29%');
});

it('says nothing of a type it does not know', () => {
  expect(factsOf('cave', { weight: 3 }, 'en').figures).toEqual([]);
  expect(factsOf('crate_container', null, 'en').figures).toEqual([]);
});

it('reads the words of the game', () => {
  expect(readable('scenes/_universe/trucks/mini_truck.tscn')).toBe('Mini truck');
  expect(readable('gold')).toBe('Gold');
  expect(factsOf('vehicle', { pilot_uuid: 'p' }, 'en').sentence).toBe('facts.driven');
  expect(factsOf('vehicle', {}, 'en').sentence).toBe('facts.parked');
});
