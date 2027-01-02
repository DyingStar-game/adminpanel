import { expect, it } from 'vitest';
import { dug, minePlan, pointAt } from './plan';
import samples from './samples.json';

it('plans each mine as the game does', () => {
  for (const sample of samples) {
    const plan = minePlan(sample.seed);
    expect([sample.seed, plan.style, plan.depth]).toEqual([
      sample.seed,
      sample.style,
      sample.depth,
    ]);
    expect(plan.levels.map((l) => l.y)).toEqual(sample.levels.map((y) => expect.closeTo(y, 2)));
    const galleries = plan.galleries.map((g) => [
      g.level,
      g.parent,
      g.branch,
      g.initial,
      ...pointAt(g, g.initial),
      ...(g.points.at(-1) ?? []),
    ]);
    expect(galleries).toEqual(sample.galleries.map((g) => g.map((v) => expect.closeTo(v, 2))));
  }
});

it('digs as far as mined and measured, and a branch only once reached', () => {
  const plan = minePlan(1);
  const [first] = plan.galleries;
  expect(dug(plan, {}, {}).get(0)).toBe(first?.initial);
  expect(dug(plan, { '0': 10 }, {}).get(0)).toBe((first?.initial ?? 0) + 10);
  expect(dug(plan, {}, { '0': 0 }).has(0)).toBe(false);
});
