import { z } from 'zod';
import type { zGetNpcResponse, zListNpcsResponse } from '@dyingstar-admin/contracts/npc';
import { ApiError } from '@/lib/api';

/**
 * Helpers and forms of the NPCs section (ADR 0031, 0033): live state, links to the cluster
 * client's studio, an NPC's identity. Error messages of the forms are codes, translated under
 * `npcs.errors.*`; the rules are the gateway's (`contracts/npc/code.ts`). How the NPCs live is
 * managed in their client's studio, not here.
 */

/** Error codes of the NPC forms. */
export type NpcFormError = 'required' | 'number' | 'wholeNumber' | 'range' | 'tooLong' | 'uuid';

/** An NPC as the gateway knows it (`{ npc }` of `GET /npcs/{id}`). */
export type NpcDetail = z.infer<typeof zGetNpcResponse>;
/** A row of the roster: the gateway's NPC, with its live status. */
export type Npc = z.infer<typeof zListNpcsResponse>['items'][number];

/**
 * What an NPC is doing on the servers: in game (connected to Horizon), played by its client but
 * not in game yet, or played by no client.
 */
export type LiveState = 'connected' | 'running' | 'stopped';
export const liveState = (live: { connected: boolean; running: boolean }): LiveState =>
  live.connected ? 'connected' : live.running ? 'running' : 'stopped';

/** The section's error message: refused to the account, or the service unreachable. */
export const npcErrorKey = (error: unknown) =>
  error instanceof ApiError && error.status === 403
    ? ('npcs.forbidden' as const)
    : ('npcs.unavailable' as const);

/** The message of a refused write: the service's wording when it gave one. */
export const writeError = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;

/** A task its client runs by hand, as the gateway names its current action (`manual:<…>`). */
export const isManualAction = (name: string) => name.startsWith('manual:');
export const actionName = (name: string) => name.replace(/^manual:/, '');

/**
 * The cluster client's studio (ADR 0033): its NPCs list, or one of its NPCs (`#/npcs/<id>`).
 * Null without a studio (`npcStudioUrl` of `GET /api/panel`).
 */
export function studioLink(base: string | null | undefined, npcId?: string): string | null {
  if (!base) return null;
  return `${base.replace(/\/+$/, '')}/#/npcs${npcId ? `/${encodeURIComponent(npcId)}` : ''}`;
}

/** Whether the cluster client plays it: its token is the one the service provisioned. */
export const isClusterNpc = (
  npc: { tokenId?: string | null },
  tokens: readonly { id: string; provisioned: boolean }[] | undefined,
) => !!npc.tokenId && !!tokens?.some((t) => t.id === npc.tokenId && t.provisioned);

// Who it is (the gateway's).

const name = z.string().trim().min(1, { error: 'required' }).max(64, { error: 'tooLong' });

/** Who it is (`PATCH /npcs/{id}`, the gateway's): its names, planet, notes. */
export const IdentityFormSchema = z.object({
  firstName: name,
  lastName: name,
  planet: z.string().trim().max(64, { error: 'tooLong' }),
  notes: z.string().max(2000, { error: 'tooLong' }),
});
export type IdentityForm = z.infer<typeof IdentityFormSchema>;

export const identityFormValues = (npc: NpcDetail['npc']): IdentityForm => ({
  firstName: npc.firstName,
  lastName: npc.lastName,
  planet: npc.planet ?? '',
  notes: npc.notes ?? '',
});

/** What changed of who it is; fields left as they were are not sent, emptied ones are `null`. */
export function identityPatch(npc: NpcDetail['npc'], form: IdentityForm) {
  const patch: {
    firstName?: string;
    lastName?: string;
    planet?: string | null;
    notes?: string | null;
  } = {};
  const firstName = form.firstName.trim();
  const lastName = form.lastName.trim();
  if (firstName !== npc.firstName) patch.firstName = firstName;
  if (lastName !== npc.lastName) patch.lastName = lastName;
  const planet = form.planet.trim() || null;
  if (planet !== npc.planet) patch.planet = planet;
  const notes = form.notes.trim() || null;
  if (notes !== npc.notes) patch.notes = notes;
  return patch;
}
