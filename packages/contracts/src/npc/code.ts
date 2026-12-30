import { z } from 'zod';
import {
  zBulkDeleteNpcsBody,
  zCreateGatewayTokenBody,
  zDialogueBody,
  zListNpcsQuery,
  zNpcPatch,
  zPatchGatewayTokenBody,
  zPutSettingsBody,
  zQuietBody,
  zVec3,
} from './generated/zod.gen';

/**
 * What the panel sends to the `npc` service's Admin writes (ADR 0031), stricter than its OpenAPI
 * where its code is (`src/admin/npcs.rs`, `moderation.rs`, `gateway_tokens.rs`, read 2026-11-29
 * from the services working copy, branch `feat/npc-llm-harness`). The service keeps who the NPCs
 * are (Keycloak account, names, planet, the token whose client declared them), the gateway
 * tokens, moderation and events; how they live is their client's (the cluster client's studio,
 * ADR 0033).
 * Hand-written, kept apart from the generated files.
 */

/** Most NPCs deleted in one call (`bulk_delete`). */
export const MAX_BULK = 1000;
/** Longest reason of an intervention (`moderation.rs` › `MAX_REASON`). */
export const MAX_REASON = 500;
/** Longest silence a moderator may order; admins may omit the duration (`mute.rs`). */
export const MODERATOR_MAX_MUTE_S = 3600;
/** Longest stay once arrived for a move order (`MAX_HOLD_S`). */
export const MAX_HOLD_S = 3600;
/** Most NPCs a token may hold (`gateway_tokens` › `max_npcs`). */
export const MAX_TOKEN_NPCS = 500;
/** The game's services a token may grant (`gateway/services.rs` › `SERVICES`). */
export const GRANTABLE_SERVICES = ['social', 'economie', 'inventory', 'market', 'mission'] as const;
export type GrantableService = (typeof GRANTABLE_SERVICES)[number];

/**
 * `GET /npcs` from a query string: its booleans come as text (`?online=true`), the numbers are
 * made numbers by the BFF's `fromQuery`.
 */
export const zPanelListNpcsQuery = zListNpcsQuery.extend({
  online: z.stringbool().optional(),
});
export type PanelListNpcsQuery = z.infer<typeof zPanelListNpcsQuery>;

/** The global switch (`PUT /settings`). */
export const zPanelSettings = zPutSettingsBody.strict();
export type PanelSettings = z.infer<typeof zPanelSettings>;

/**
 * `PATCH /npcs/{id}`: its names, planet and notes (the service denies the others), one at least;
 * `null` clears a nullable field.
 */
export const zPanelNpcPatch = zNpcPatch
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'At least one field is required' });
export type PanelNpcPatch = z.infer<typeof zPanelNpcPatch>;

/** `POST /npcs/bulk-delete`: one NPC at least. */
export const zPanelBulkDelete = zBulkDeleteNpcsBody
  .extend({ ids: zBulkDeleteNpcsBody.shape.ids.min(1).max(MAX_BULK) })
  .strict();
export type PanelBulkDelete = z.infer<typeof zPanelBulkDelete>;

const reason = z.string().trim().min(1).max(MAX_REASON);

/** `POST /npcs/{id}/stop`: why, if said. */
export const zPanelReason = z.object({ reason: reason.optional() }).strict();
export type PanelReason = z.infer<typeof zPanelReason>;

/** Kick, quarantine, ban: a sanction needs a reason (`make` › `is_sanction`). */
export const zPanelSanction = z.object({ reason }).strict();
export type PanelSanction = z.infer<typeof zPanelSanction>;

/** `POST /npcs/{id}/quiet`: a duration for a moderator (the service checks who); a reason. */
export const zPanelQuiet = zQuietBody
  .extend({ durationS: z.int().gte(1).optional(), reason: reason.optional() })
  .strict();
export type PanelQuiet = z.infer<typeof zPanelQuiet>;

const holdS = z.int().gte(0).lte(MAX_HOLD_S).optional();

/** `POST /npcs/{id}/move`: to a place it sees, to a position, or home. */
export const zPanelMove = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('go_to_place'),
      place_id: z.string().trim().min(1),
      hold_s: holdS,
      reason: reason.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('go_to_position'),
      position: zVec3,
      frame: z.string().trim().min(1).nullish(),
      hold_s: holdS,
      reason: reason.optional(),
    })
    .strict(),
  z.object({ kind: z.literal('go_home'), hold_s: holdS, reason: reason.optional() }).strict(),
]);
export type PanelMove = z.infer<typeof zPanelMove>;

/** `POST /npcs/{id}/remote/forget`: one memory, or all. */
export const zPanelForget = z
  .object({ memoryId: z.string().trim().min(1).optional(), reason: reason.optional() })
  .strict();
export type PanelForget = z.infer<typeof zPanelForget>;

/** `POST /npcs/{id}/remote/dialogue`: a tree and/or one opened for a player. */
export const zPanelDialogue = zDialogueBody
  .extend({ yaml: z.string().trim().min(1).max(200_000).optional(), reason: reason.optional() })
  .strict()
  .refine((b) => b.yaml !== undefined || b.open !== undefined, {
    message: '`yaml`, `open`, or both',
  })
  .refine((b) => (b.open === undefined) === (b.player === undefined), {
    message: '`open` goes with `player`',
    path: ['player'],
  });
export type PanelDialogue = z.infer<typeof zPanelDialogue>;

const grants = z.partialRecord(z.enum(GRANTABLE_SERVICES), z.enum(['read', 'write']));

/** `POST /gateway-tokens`: a label, how many NPCs, vehicles, services. */
export const zPanelGatewayTokenCreate = zCreateGatewayTokenBody
  .extend({
    label: z.string().trim().min(1).max(100),
    maxNpcs: z.int().gte(1).lte(MAX_TOKEN_NPCS).optional(),
    services: grants.optional(),
  })
  .strict();
export type PanelGatewayTokenCreate = z.infer<typeof zPanelGatewayTokenCreate>;

/** `PATCH /gateway-tokens/{id}`: one field at least. */
export const zPanelGatewayTokenPatch = zPatchGatewayTokenBody
  .extend({ maxNpcs: z.int().gte(1).lte(MAX_TOKEN_NPCS).optional(), services: grants.optional() })
  .strict()
  .refine((p) => Object.keys(p).length > 0, { message: 'At least one field is required' });
export type PanelGatewayTokenPatch = z.infer<typeof zPanelGatewayTokenPatch>;

/** Longest phrase the panel sends to the list of forbidden words (the gateway takes 8 words). */
export const MAX_PHRASE = 200;
/** `POST /speech-blocklist`: a word or a phrase no NPC may say (`src/admin/speech.rs`). */
export const zPanelPhrase = z.object({ phrase: z.string().trim().min(1).max(MAX_PHRASE) }).strict();
/** `POST /speech-blocklist/test`: would an NPC be refused this text? */
export const zPanelSpeechTest = z.object({ text: z.string().trim().min(1).max(1000) }).strict();
