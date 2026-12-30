import type { MissionStep } from '@dyingstar-admin/contracts/universesimulator';
import type { Mark, Network } from './marks';

/** The styles of steps, the simplest first: the game plays them for the simulator's missions too. */
export const STEP_KINDS = ['visit', 'deliver', 'transport'] as const;
export type StepKind = (typeof STEP_KINDS)[number];
/** The simulator's bound (its ADR 0032). */
export const MOST_STEPS = 5;
const MOST_GOODS = 100_000;

/** A step as it is typed: the places by name. */
export interface StepDraft {
  id: number;
  kind: StepKind;
  from: string;
  to: string;
  good?: string;
  quantity: string;
}

export const newStep = (id: number): StepDraft => ({
  id,
  kind: 'visit',
  from: '',
  to: '',
  quantity: '',
});

/** The whole number written, when it is within bounds. */
export function within(text: string, least: number, most: number): number | null {
  const value = /^\d+$/.test(text.trim()) ? Number(text) : NaN;
  return value >= least && value <= most ? value : null;
}

export const villageNamed = (villages: readonly Mark[], name: string) =>
  villages.find((v) => v.name?.toLowerCase() === name.trim().toLowerCase());

/** What the village a transport leaves from has of its good; undefined when it cannot be told. */
export function onShelves(
  draft: StepDraft,
  villages: readonly Mark[],
  network: Network | undefined,
): number | undefined {
  const from = draft.kind === 'transport' && villageNamed(villages, draft.from);
  const village = from && network?.villages.find((v) => v.id === from.id);
  if (!village || !draft.good) return undefined;
  return village.stocks.find((s) => s.resourceId === draft.good)?.available ?? 0;
}

/** The step as the simulator takes it; null while something is missing. */
export function readStep(draft: StepDraft, villages: readonly Mark[]): MissionStep | null {
  const villageId = villageNamed(villages, draft.to)?.id;
  if (!villageId) return null;
  if (draft.kind === 'visit') return { kind: 'visit', villageId };
  const quantity = within(draft.quantity, 1, MOST_GOODS);
  if (!draft.good || quantity === null) return null;
  const goods = { villageId, resourceId: draft.good, quantity };
  if (draft.kind === 'deliver') return { kind: 'deliver', ...goods };
  const fromVillageId = villageNamed(villages, draft.from)?.id;
  if (!fromVillageId || fromVillageId === villageId) return null;
  return { kind: 'transport', fromVillageId, ...goods };
}
