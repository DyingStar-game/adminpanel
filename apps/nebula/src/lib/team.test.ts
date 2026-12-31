import { expect, it } from 'vitest';
import type { JournalEntry } from '@dyingstar-admin/schemas';
import { affectedBy, colorOf, initials, lookOf } from './team';

const camera = { lat: 10, lon: 190, metresPerPixel: 5 };

it('tells where one looks, not which player', () => {
  const view = { bodyId: 'b', subject: 'npcs', selection: { kind: 'npc', id: 'n' } as const };
  expect(lookOf(view, camera)).toMatchObject({ lat: 10, lon: -170, selection: { id: 'n' } });
  const player = { ...view, selection: { kind: 'player', id: 'p' } as const };
  expect(lookOf(player, camera)?.selection).toBeNull();
  expect(lookOf({ ...view, bodyId: null }, camera)).toBeNull();
});

it('shortens a name, and gives it one colour', () => {
  expect(initials({ name: 'Ada Lovelace', user: 'ada' })).toBe('AL');
  expect(initials({ name: null, user: 'dev-admin' })).toBe('DA');
  expect(colorOf('ada')).toBe(colorOf('ada'));
});

it('reads again what a change touches', () => {
  const news = [{ section: 'events' }, { section: 'items' }] as JournalEntry[];
  expect(affectedBy(news)).toEqual(expect.arrayContaining(['simulation', 'body-map', 'journal']));
});
