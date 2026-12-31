import { expect, it } from 'vitest';
import { ageOf, characterOf, movesOf, postText } from './life';

const day = { day: '', villageId: '', children: 0, adults: 0, elders: 0 };

it('adds up who came and who went', () => {
  const move = { births: 1, deaths: 2, arrivals: 3, departures: 4 };
  expect(
    movesOf([
      { ...day, ...move },
      { ...day, ...move },
    ]),
  ).toEqual({
    births: 2,
    deaths: 4,
    arrivals: 6,
    departures: 8,
  });
});

it('says an age in whole years, never below birth', () => {
  expect(ageOf({ bornYears: -20.4 }, 3)).toBe(23);
  expect(ageOf({ bornYears: 3.2 }, 3)).toBe(0);
});

it('names a post, numbered when there are several, and one it never heard of', () => {
  const n = ((key: string) => key) as unknown as Parameters<typeof postText>[0];
  expect(postText(n, 'mayor')).toBe('folk.posts.mayor');
  expect(postText(n, 'storekeeper_3')).toBe('folk.posts.storekeeper 3');
  expect(postText(n, 'well_digger')).toBe('Well digger');
});

it('knows a character only when it is told', () => {
  expect(characterOf({ traits: { character: 0.4 } })).toBe(0.4);
  expect(characterOf({ traits: {} })).toBeNull();
});
