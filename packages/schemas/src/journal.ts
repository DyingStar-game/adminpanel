import { z } from 'zod';
import { Permission } from './permissions';

/**
 * The common journal (ADR 0035 › The journal): what the staff changed through the panel, whatever
 * the service. The first part of a route (`/api/<section>/…`), and the right that lets one read it.
 */
export const JOURNAL_SECTIONS = {
  social: Permission.socialModerate,
  exploration: Permission.persistenceRead,
  items: Permission.persistenceRead,
  economie: Permission.economieDashboard,
  simulation: Permission.simulationView,
  events: Permission.eventsView,
  weather: Permission.persistenceRead,
  npc: Permission.npcView,
  law: Permission.lawWrite,
  mission: Permission.missionRead,
  market: Permission.marketRead,
} as const satisfies Record<string, Permission>;
export type JournalSection = keyof typeof JOURNAL_SECTIONS;
export const JOURNAL_SECTION_IDS = Object.keys(JOURNAL_SECTIONS) as [
  JournalSection,
  ...JournalSection[],
];

export const JournalEntrySchema = z.object({
  /** Sorts by time; what the next page starts after. */
  id: z.string(),
  at: z.iso.datetime(),
  section: z.enum(JOURNAL_SECTION_IDS),
  user: z.string().nullable(),
  /** Method and route, `POST /reports/:id/escalate`: what was done. */
  action: z.string(),
  /** The id of what it was done to, when the request names one. */
  target: z.string().nullable(),
  /** The name the request gives to it (a law, a corporation). */
  name: z.string().nullable().default(null),
  /** What the person wrote to explain it. */
  reason: z.string().nullable(),
  status: z.int(),
  /** The same thing done several times in a row, to several targets. */
  count: z.int().default(1),
});
export type JournalEntry = z.infer<typeof JournalEntrySchema>;

export const JournalQuerySchema = z.object({
  before: z
    .string()
    .regex(/^\d{1,18}$/)
    .optional(),
  section: z.enum(JOURNAL_SECTION_IDS).optional(),
  user: z.string().trim().max(100).optional(),
  target: z.string().max(100).optional(),
});
export type JournalQuery = z.infer<typeof JournalQuerySchema>;

export const JournalPageSchema = z.object({
  entries: z.array(JournalEntrySchema),
  /** Given as `before`, the page after; null at the end. */
  next: z.string().nullable(),
  /** Since when it is kept; null: only since the panel started. */
  days: z.int().nullable(),
});
export type JournalPage = z.infer<typeof JournalPageSchema>;
