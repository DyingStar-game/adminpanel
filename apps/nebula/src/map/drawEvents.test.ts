import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BREAKDOWN, fakeContext, happening, mark } from '~/test/fixtures';
import { announce } from '~/lib/events';
import { drawEvents, gather } from './drawEvents';

beforeEach(() => vi.stubGlobal('Path2D', vi.fn()));
afterEach(() => vi.unstubAllGlobals());

const members = ['a', 'b', 'c'].map((id) => mark({ id }));
const events = announce(
  [
    happening({ from: 20 }),
    happening({ from: 30 }),
    happening({ kind: BREAKDOWN }),
    happening({ villageId: 'b', from: 40 }),
  ],
  10,
);

it('gathers villages under one sign by family, telling what has begun', () => {
  expect(gather({ members }, events)).toEqual([
    { family: 'security', villages: 2, begun: false },
    { family: 'technical', villages: 1, begun: true },
  ]);
});

it('writes how many villages share an event, and says where to click', () => {
  const { context, texts } = fakeContext();
  const at = { mark: members[0] ?? mark(), x: 100, y: 100 };
  expect(drawEvents(context, { ...at, members }, events)).toMatchObject({ x: 100, r: 20 });
  expect(texts).toEqual(['2']);
  expect(drawEvents(context, { ...at, members: members.slice(2) }, events)).toBeNull();
});
