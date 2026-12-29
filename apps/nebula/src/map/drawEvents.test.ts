import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeContext, happening, mark } from '~/test/fixtures';
import { drawEvents, gather } from './drawEvents';

beforeEach(() => vi.stubGlobal('Path2D', vi.fn()));
afterEach(() => vi.unstubAllGlobals());

const members = ['a', 'b', 'c'].map((id) => mark({ id }));
const events = {
  now: 10,
  of: new Map([
    ['a', [happening({ from: 20 }), happening({ from: 30 }), happening({ kind: 'breakdown' })]],
    ['b', [happening({ from: 40 })]],
  ]),
};

it('gathers villages under one sign by kind, telling what has begun', () => {
  expect(gather({ members }, events)).toEqual([
    { kind: 'inspection', villages: 2, begun: false },
    { kind: 'breakdown', villages: 1, begun: true },
  ]);
});

it('writes how many villages share an event, and says where to click', () => {
  const { context, texts } = fakeContext();
  const at = { mark: members[0] ?? mark(), x: 100, y: 100 };
  expect(drawEvents(context, { ...at, members }, events)).toMatchObject({ x: 100, r: 20 });
  expect(texts).toEqual(['2']);
  expect(drawEvents(context, { ...at, members: members.slice(2) }, events)).toBeNull();
});
