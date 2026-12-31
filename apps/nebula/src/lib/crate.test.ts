import { expect, it } from 'vitest';
import { crateStory } from './crate';

const now = 10_000_000;
const left = (ago: number) => ({ content: { left_at: now / 1000 - ago, left_by: 'p' } });

it('tells a crate left from one abandoned, by the rule of the game', () => {
  expect(crateStory(left(60), false, now).events[0]?.what).toBe('left');
  expect(crateStory(left(1800), false, now).events[0]?.what).toBe('abandoned');
  expect(crateStory(left(1800), true, now).events).toEqual([]);
});

it('tells who stole it, from whom, and whose it is', () => {
  const content = {
    owner: 'Ada',
    stolen: { from: 'truck', by: 'thief', victim: '', at: 5 },
    for_mission: { id: 'm', title: 'Iron for M0001' },
  };
  expect(crateStory({ content }, true, now)).toEqual({
    owner: 'Ada',
    mission: 'Iron for M0001',
    events: [{ what: 'stolen', by: 'thief', victim: undefined, at: 5000 }],
  });
});

it('says nothing of an empty crate, or of what it cannot read', () => {
  expect(crateStory({ content: {} }, false).events).toEqual([]);
  expect(crateStory({ content: { stolen: 'yes', left_at: 'x' } }, false).events).toEqual([]);
  expect(crateStory(null, false).events).toEqual([]);
});
