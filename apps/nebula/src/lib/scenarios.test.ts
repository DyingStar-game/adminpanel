import { describe, expect, it } from 'vitest';
import { eventful, eventKind, happening, mark, planOf } from '~/test/fixtures';
import { groundOf } from '~/hooks/useEvents';
import type { Happening } from './events';
import { inUnit, mayPlay, plannable, timeline } from './scenarios';

const HOUR = 3600;
const VISIT = eventKind('Visit', { plan: planOf({ ahead: 2 * HOUR, apart: 24 * HOUR }) });
const WALL = eventKind('Wall', { plan: planOf({ ahead: 180 }) });
const COSTLY = eventKind('Costly', { plan: planOf({ allowed: false }) });
const kinds = [VISIT, WALL, COSTLY];
const step = (kind: string, hours: number) => ({ kind, after: hours * HOUR });

describe('timeline', () => {
  const place = (steps: ReturnType<typeof step>[], events: Happening[] = []) =>
    timeline(steps, kinds, groundOf(eventful({ kinds, events }), mark({ id: 'a' })), events).map(
      ({ at, late }) => [at === null ? null : at / HOUR, late],
    );

  it('has each step after the one before, no sooner than the game can be told', () => {
    expect(place([step('Wall', 0), step('Visit', 5), step('Wall', 1)])).toEqual([
      [0.05, false],
      [5.05, false],
      [6.05, false],
    ]);
    expect(place([step('Visit', 0)])).toEqual([[2, false]]);
  });

  it('moves a step to the first moment with room, and what follows with it', () => {
    const there = [happening({ kind: VISIT, from: 10 * HOUR, to: 16 * HOUR })];
    expect(place([step('Visit', 5), step('Wall', 1)], there)).toEqual([
      [40, true],
      [41, false],
    ]);
  });

  it('keeps its own steps apart, as long as they last elsewhere', () => {
    const elsewhere = [happening({ villageId: 'b', kind: VISIT, from: 0, to: 6 * HOUR })];
    expect(place([step('Visit', 5), step('Visit', 1)], elsewhere)).toEqual([
      [5, false],
      [35, true],
    ]);
  });

  it('says what cannot come: no room, or a kind that is gone', () => {
    const waiting = [happening({ kind: VISIT })];
    expect(place([step('Visit', 5), step('Riot', 1), step('Wall', 1)], waiting)).toEqual([
      [null, false],
      [null, false],
      [7, false],
    ]);
  });
});

it('is played by who may plan all of it', () => {
  expect(plannable(kinds)).toEqual([VISIT, WALL]);
  expect(mayPlay([step('Visit', 0)], kinds)).toBe(true);
  expect(mayPlay([step('Visit', 0), step('Costly', 0)], kinds)).toBe(false);
  expect(mayPlay([step('Riot', 0)], kinds)).toBe(false);
});

it('reads a delay in the largest whole unit', () => {
  expect([0, 1800, 7200, 129_600, 172_800].map(inUnit)).toEqual([
    { value: 0, unit: 'hours' },
    { value: 30, unit: 'minutes' },
    { value: 2, unit: 'hours' },
    { value: 36, unit: 'hours' },
    { value: 2, unit: 'days' },
  ]);
});
