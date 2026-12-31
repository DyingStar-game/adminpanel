import { expect, it } from 'vitest';
import { mark, network, stock, village } from '~/test/fixtures';
import { newStep, onShelves, readStep, within, type StepDraft } from './missionSteps';

const villages = [mark({ id: 'a', name: 'M0001' }), mark({ id: 'b', name: 'F0001' })];
const draft = (over: Partial<StepDraft>): StepDraft => ({ ...newStep(1), to: 'f0001 ', ...over });

it('reads a step of each style, and none while something is missing', () => {
  const goods = { good: 'ore', quantity: '80' };
  expect(readStep(draft({}), villages)).toEqual({ kind: 'visit', villageId: 'b' });
  expect(readStep(draft({ kind: 'deliver', ...goods }), villages)).toEqual({
    kind: 'deliver',
    villageId: 'b',
    resourceId: 'ore',
    quantity: 80,
  });
  const transport = { kind: 'transport', from: 'M0001', ...goods } as const;
  expect(readStep(draft(transport), villages)).toMatchObject({ fromVillageId: 'a', quantity: 80 });
  const missing: Partial<StepDraft>[] = [
    { to: 'nowhere' },
    { kind: 'deliver', quantity: '80' },
    { ...transport, quantity: '0' },
    { ...transport, from: '' },
    { ...transport, from: 'F0001' },
  ];
  expect(missing.map((over) => readStep(draft(over), villages))).toEqual(missing.map(() => null));
});

it('tells what the village of departure has of the good', () => {
  const world = network({ villages: [village('a', [stock({ available: 40 })])] });
  const from = (over: Partial<StepDraft>) =>
    onShelves(draft({ kind: 'transport', from: 'M0001', good: 'ore', ...over }), villages, world);
  expect([from({}), from({ good: 'gold' })]).toEqual([40, 0]);
  expect([from({ from: 'F0001' }), from({ kind: 'deliver' })]).toEqual([undefined, undefined]);
});

it('takes whole numbers within bounds', () => {
  expect(['5', ' 5 ', '0', '11', '1.5', ''].map((t) => within(t, 1, 10))).toEqual([
    5,
    5,
    null,
    null,
    null,
    null,
  ]);
});
