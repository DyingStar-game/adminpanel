import { z } from 'zod';

/**
 * Tabs of the NPCs section (ADR 0031, 0033), all the gateway's; how the NPCs live (routines,
 * villages) is in the cluster client's studio.
 */
export const NPCS_TABS = ['roster', 'activity', 'tokens'] as const;
export type NpcsTab = (typeof NPCS_TABS)[number];

/** Tabs of an NPC's page, the gateway's; its routine, tasks and logs are in its client's studio. */
export const NPC_TABS = ['overview', 'moderation', 'events', 'identity'] as const;
export type NpcTab = (typeof NPC_TABS)[number];

/** Rows of a roster page. */
export const NPC_PAGE_SIZE = 50;

const flag = z.enum(['true', 'false']).optional().catch(undefined);
const text = (max: number) => z.string().trim().max(max).optional().catch(undefined);

/**
 * NPCs section state carried by the URL (ADR 0024, 0026, 0027), so every view is shareable: the
 * tab; the roster's filters (gateway token, in game, name or login) and page; the event kind of
 * the activity feed.
 */
export const NpcsSearchSchema = z.object({
  tab: z.enum(NPCS_TABS).catch('roster').default('roster'),
  q: text(64),
  token: z.uuid().optional().catch(undefined),
  online: flag,
  page: z.coerce.number().int().min(1).catch(1).default(1),
  kind: text(64),
});
export type NpcsSearch = z.infer<typeof NpcsSearchSchema>;

/**
 * An NPC's page state: its tab (`moderation` is what the cluster client's studio links to,
 * `/npcs/<id>?tab=moderation`).
 */
export const NpcSearchSchema = z.object({
  tab: z.enum(NPC_TABS).catch('overview').default('overview'),
});
export type NpcSearch = z.infer<typeof NpcSearchSchema>;
