import { describe, expect, it } from 'vitest';
import type { MineralSource } from '@dyingstar-admin/contracts/universesimulator';
import { network, stock, village } from '~/test/fixtures';
import { buildChain, buildFlow, GROUND, OTHERS } from './chain';

const low = () => stock({ available: 10, autonomyHours: 2 });
const source = (villageId: string, remainingUnits: number | null = null): MineralSource => ({
  id: villageId,
  villageId,
  resourceId: 'ore',
  remainingUnits,
  maxUnitsPerMission: 100,
});
const road = (from: string, to: string, over = {}) => ({
  id: `${from}-${to}`,
  fromVillageId: from,
  toVillageId: to,
  cost: 1,
  bidirectional: true,
  active: true,
  ...over,
});
const leg = (to: string, quantity: number, over = {}) => ({
  legId: `${to}/${quantity}`,
  resourceId: 'ore',
  fromVillageId: null,
  toVillageId: to,
  quantity,
  status: 'published',
  ...over,
});

const causesOf = (net: Parameters<typeof network>[0], sources: MineralSource[] = []) =>
  Object.fromEntries(
    buildChain(network(net), sources, 'ore').shortages.map((s) => [
      s.village.id,
      [s.cause, s.from?.id].filter(Boolean).join(':'),
    ]),
  );

describe('why a village lacks something', () => {
  it('waits for goods already ordered, offered or not yet', () => {
    expect(
      causesOf({
        villages: [village('a', [low()]), village('b', [low()])],
        activeLegs: [leg('a', 50), leg('b', 50, { status: 'held' })] as never,
      }),
    ).toEqual({ a: 'offered', b: 'held' });
  });

  it('digs its own, or did until the ground was empty', () => {
    expect(
      causesOf({ villages: [village('a', [low()]), village('b', [low()])] }, [
        source('a'),
        source('b', 0),
      ]),
    ).toEqual({ a: 'digs', b: 'dry' });
  });

  it('names the nearest supplier along open roads, in the right direction', () => {
    const rich = () => stock({ available: 900 });
    expect(
      causesOf({
        villages: [
          village('near', [rich()]),
          village('far', [rich()]),
          village('a', [low()]),
          village('b', [low()]),
          village('lone', [low()]),
        ],
        routes: [
          road('far', 'a', { cost: 9 }),
          road('near', 'mid', { cost: 2 }),
          road('mid', 'a', { cost: 2 }),
          // One way out of b: nothing can come to it.
          road('b', 'near', { bidirectional: false }),
          road('near', 'lone', { active: false }),
        ] as never,
      }),
    ).toEqual({ a: 'supplier:near', b: 'nobody', lone: 'cut' });
  });

  it('asks a village that digs when nobody has any to spare; all it holds is to be sent', () => {
    const net = {
      villages: [
        village('a', [low()]),
        village('pit', [stock({ available: 0, minThreshold: null })]),
      ],
      routes: [road('pit', 'a')] as never,
    };
    expect(causesOf(net, [source('pit')])).toEqual({ a: 'mine:pit' });
    net.villages[1] = village('pit', [stock({ available: 60 })]);
    expect(causesOf(net, [source('pit')])).toEqual({ a: 'supplier:pit' });
  });
});

describe('what is refined', () => {
  const ingots = (over = {}) => stock({ resourceId: 'ingot', available: 10, ...over });
  const chainOf = (net: Parameters<typeof network>[0], sources: MineralSource[] = []) =>
    buildChain(network(net), sources, 'ingot', 'ore');
  const refinery = (id: string, stocks: ReturnType<typeof stock>[]) => ({
    ...village(id, stocks),
    refines: true,
  });

  it('is made at home from the ore there, else on its way from who has ore', () => {
    const chain = chainOf({
      villages: [
        refinery('works', [ingots(), stock({ available: 300 })]),
        refinery('hungry', [ingots()]),
        village('pit', [stock({ available: 900 })]),
      ],
      routes: [road('pit', 'hungry')] as never,
    });
    expect(chain.shortages.map((s) => [s.village.id, s.cause, s.from?.id])).toEqual([
      ['hungry', 'input', 'pit'],
      ['works', 'refines', undefined],
    ]);
    expect(chain.made).toEqual({ places: 2, input: 800 });
    expect(chain.jam?.step).toBe('made');
  });

  it('is never dug where it lacks: another mine is asked, not its own ore without a refinery', () => {
    const chain = chainOf(
      {
        villages: [village('a', [ingots(), stock({ available: 500 })]), village('b', [])],
        routes: [road('a', 'b')] as never,
      },
      [source('a'), source('b')],
    );
    expect(chain.shortages[0]).toMatchObject({ cause: 'mine', from: { id: 'b' } });
    expect(chain.dug).toEqual({ places: 2, dry: 0 });
  });
});

it('sums up each step, and says where most of it jams', () => {
  const chain = buildChain(
    network({
      villages: [
        village('a', [low()]),
        village('b', [stock({ available: 0, netFlowPerHour: -5 })]),
        village('c', [stock({ available: 500 })]),
        village('d', [stock({ resourceId: 'steel', available: 0 })]),
      ],
      activeLegs: [leg('a', 50), leg('b', 30), leg('b', 7, { resourceId: 'steel' })] as never,
    }),
    [source('a', 0), source('c')],
    'ore',
  );
  expect(chain).toMatchObject({
    dug: { places: 2, dry: 1 },
    stored: { available: 510, spare: 510 },
    carried: { offered: 80, held: 0, legs: 2 },
    used: { villages: 3, short: 2, perHour: 5 },
    jam: { cause: 'offered', step: 'carried', count: 2 },
  });
  expect(chain.shortages.map((s) => s.village.id)).toEqual(['b', 'a']);
});

it('stays quick on a large network', () => {
  const villages = Array.from({ length: 5000 }, (_, i) => village(`v${i}`, [low()]));
  villages[0] = village('v0', [stock({ available: 9000 })]);
  const routes = villages.slice(1).map((v, i) => road(`v${Math.floor(i / 3)}`, v.id)) as never;
  const start = performance.now();
  const chain = buildChain(network({ villages, routes }), [], 'ore');
  expect(chain.jam).toMatchObject({ cause: 'supplier', count: 4999 });
  expect(performance.now() - start).toBeLessThan(500);
});

it('groups the flow: the largest by name, the others together, nothing lost', () => {
  const legs = Array.from({ length: 10 }, (_, i) =>
    leg(`v${i}`, 10 * (i + 1), i % 2 ? { status: 'held', fromVillageId: 'depot' } : {}),
  );
  const flow = buildFlow(network({ activeLegs: legs as never }), 'ore', 4);
  expect(flow.total).toBe(550);
  expect(flow.to.map((n) => n.id)).toEqual(['v9', 'v8', 'v7', OTHERS]);
  expect(flow.to.at(-1)).toMatchObject({ places: 7, value: 280 });
  expect(flow.from.map((n) => n.id)).toEqual(['depot', GROUND]);
  const total = (links: { value: number }[]) => links.reduce((sum, l) => sum + l.value, 0);
  expect([total(flow.left), total(flow.right), total(flow.states)]).toEqual([550, 550, 550]);
});
