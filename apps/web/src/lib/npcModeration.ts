import { z } from 'zod';
import {
  MAX_HOLD_S,
  MAX_REASON,
  MAX_TOKEN_NPCS,
  MODERATOR_MAX_MUTE_S,
  GRANTABLE_SERVICES,
  type GatewayTokenListed,
  type PanelGatewayTokenCreate,
  type PanelGatewayTokenPatch,
  type PanelMove,
} from '@dyingstar-admin/contracts/npc';

/**
 * Forms of the interventions on an NPC in game and of the gateway tokens (ADR 0033). Error
 * messages are codes translated under `npcs.errors.*`; the bounds are the gateway's
 * (`contracts/npc/code.ts`).
 */

const reason = z.string().trim().max(MAX_REASON, { error: 'tooLong' });
const optionalNumber = (min: number, max: number) =>
  z.union([
    z.nan(),
    z
      .number()
      .int({ error: 'wholeNumber' })
      .min(min, { error: 'range' })
      .max(max, { error: 'range' }),
  ]);
const coordinate = z.union([z.nan(), z.number({ error: 'number' })]);

/** Silence: a duration (minutes; a moderator must give one, 60 at most), a reason. */
export const QuietFormSchema = z.object({
  minutes: optionalNumber(1, (MODERATOR_MAX_MUTE_S / 60) * 24 * 365),
  reason,
});
export type QuietForm = z.infer<typeof QuietFormSchema>;
export const QUIET_DEFAULTS: QuietForm = { minutes: 15, reason: '' };
export const quietBody = (form: QuietForm) => ({
  ...(Number.isNaN(form.minutes) ? {} : { durationS: form.minutes * 60 }),
  ...(form.reason ? { reason: form.reason } : {}),
});

/** Sending it somewhere: home, a place it sees, or a position (in an object's frame). */
export const MoveFormSchema = z
  .object({
    kind: z.enum(['go_home', 'go_to_place', 'go_to_position']),
    placeId: z.string().trim(),
    x: coordinate,
    y: coordinate,
    z: coordinate,
    frame: z.string().trim(),
    holdS: optionalNumber(0, MAX_HOLD_S),
    reason,
  })
  .superRefine((form, ctx) => {
    if (form.kind === 'go_to_place' && !form.placeId)
      ctx.addIssue({ code: 'custom', path: ['placeId'], message: 'required' });
    if (form.kind === 'go_to_position') {
      for (const axis of ['x', 'y', 'z'] as const) {
        if (Number.isNaN(form[axis]))
          ctx.addIssue({ code: 'custom', path: [axis], message: 'required' });
      }
    }
  });
export type MoveForm = z.infer<typeof MoveFormSchema>;
export const MOVE_DEFAULTS: MoveForm = {
  kind: 'go_home',
  placeId: '',
  x: Number.NaN,
  y: Number.NaN,
  z: Number.NaN,
  frame: '',
  holdS: Number.NaN,
  reason: '',
};
export function moveBody(form: MoveForm): PanelMove {
  const common = {
    ...(Number.isNaN(form.holdS) ? {} : { hold_s: form.holdS }),
    ...(form.reason ? { reason: form.reason } : {}),
  };
  if (form.kind === 'go_to_place')
    return { kind: 'go_to_place', place_id: form.placeId, ...common };
  if (form.kind === 'go_to_position') {
    return {
      kind: 'go_to_position',
      position: { x: form.x, y: form.y, z: form.z },
      ...(form.frame ? { frame: form.frame } : {}),
      ...common,
    };
  }
  return { kind: 'go_home', ...common };
}

/** Kick, quarantine or ban: a reason is required. */
export const SanctionFormSchema = z.object({
  kind: z.enum(['kick', 'quarantine', 'ban']),
  reason: reason.min(1, { error: 'required' }),
});
export type SanctionForm = z.infer<typeof SanctionFormSchema>;

/** A game master's dialogue: a tree (YAML) and / or one of its dialogues opened for a player. */
export const DialogueFormSchema = z
  .object({
    yaml: z.string().max(200_000, { error: 'tooLong' }),
    open: z.string().trim().max(64, { error: 'tooLong' }),
    player: z.string().trim(),
    reason,
  })
  .superRefine((form, ctx) => {
    if (!form.yaml.trim() && !form.open)
      ctx.addIssue({ code: 'custom', path: ['yaml'], message: 'required' });
    if (!!form.open !== !!form.player)
      ctx.addIssue({ code: 'custom', path: ['player'], message: 'required' });
    if (form.player && !z.uuid().safeParse(form.player).success)
      ctx.addIssue({ code: 'custom', path: ['player'], message: 'uuid' });
  });
export type DialogueForm = z.infer<typeof DialogueFormSchema>;
export const DIALOGUE_DEFAULTS: DialogueForm = { yaml: '', open: '', player: '', reason: '' };
export const dialogueBody = (form: DialogueForm) => ({
  ...(form.yaml.trim() ? { yaml: form.yaml } : {}),
  ...(form.open ? { open: form.open, player: form.player } : {}),
  ...(form.reason ? { reason: form.reason } : {}),
});

// Gateway tokens.

export type Grant = 'none' | 'read' | 'write';

/** A token as edited: its label (new ones), limit, vehicles, and a grant per game service. */
export const TokenFormSchema = z.object({
  label: z.string().trim().min(1, { error: 'required' }).max(100, { error: 'tooLong' }),
  maxNpcs: z
    .number({ error: 'wholeNumber' })
    .int({ error: 'wholeNumber' })
    .min(1, { error: 'range' })
    .max(MAX_TOKEN_NPCS, { error: 'range' }),
  vehicles: z.boolean(),
  services: z.record(z.enum(GRANTABLE_SERVICES), z.enum(['none', 'read', 'write'])),
});
export type TokenForm = z.infer<typeof TokenFormSchema>;

const noGrants = Object.fromEntries(
  GRANTABLE_SERVICES.map((s) => [s, 'none']),
) as TokenForm['services'];
export const TOKEN_DEFAULTS: TokenForm = {
  label: '',
  maxNpcs: 3,
  vehicles: false,
  services: { ...noGrants },
};

export const tokenFormValues = (token: GatewayTokenListed): TokenForm => ({
  label: token.label,
  maxNpcs: token.maxNpcs,
  vehicles: token.vehicles,
  services: { ...noGrants, ...token.services },
});

const grantsOf = (services: TokenForm['services']) =>
  Object.fromEntries(Object.entries(services).filter(([, g]) => g !== 'none')) as Record<
    string,
    'read' | 'write'
  >;

export const tokenCreateBody = (form: TokenForm): PanelGatewayTokenCreate => ({
  label: form.label,
  maxNpcs: form.maxNpcs,
  vehicles: form.vehicles,
  services: grantsOf(form.services),
});

/** What changed of a token (its label cannot change). */
export function tokenPatch(token: GatewayTokenListed, form: TokenForm): PanelGatewayTokenPatch {
  const patch: PanelGatewayTokenPatch = {};
  if (form.maxNpcs !== token.maxNpcs) patch.maxNpcs = form.maxNpcs;
  if (form.vehicles !== token.vehicles) patch.vehicles = form.vehicles;
  const services = grantsOf(form.services);
  if (
    JSON.stringify(Object.entries(services).sort()) !==
    JSON.stringify(Object.entries(token.services).sort())
  ) {
    patch.services = services;
  }
  return patch;
}

/** A silence's end, in epoch seconds, as a date; `null`: until lifted. */
export const muteEnd = (untilS: number | null | undefined) =>
  untilS ? new Date(untilS * 1000).toISOString() : null;
