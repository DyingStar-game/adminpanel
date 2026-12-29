import { expect, it } from 'vitest';
import { resource } from '~/test/fixtures';
import { catalogue } from './resources';

const items = [
  resource('ingot', { refinedFrom: 'ore', nameFr: "Lingots d'or" }),
  resource('water', { category: 'water' }),
  resource('ring', { refinedFrom: 'ingot' }),
  resource('ore', { category: 'ore' }),
];

it('tells what is dug from what is made, each made one under what it comes from', () => {
  expect(catalogue(items, 'en').map((r) => [r.code, r.nature])).toEqual([
    ['ore', 'raw'],
    ['ingot', 'refined'],
    ['ring', 'refined'],
    ['water', 'other'],
  ]);
});

it('speaks French when it can', () => {
  const labels = catalogue(items, 'fr').map((r) => r.label);
  expect(labels).toContain("Lingots d'or");
  expect(labels).toContain('water');
});

it('lists everything once, even an unknown origin or a loop', () => {
  const odd = [
    resource('a', { refinedFrom: 'b' }),
    resource('b', { refinedFrom: 'a' }),
    resource('c', { refinedFrom: 'gone' }),
  ];
  expect(
    catalogue(odd, 'en')
      .map((r) => r.code)
      .sort(),
  ).toEqual(['a', 'b', 'c']);
});
