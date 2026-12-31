import { z } from 'zod';
import { JournalEntrySchema } from './journal';

const id = z.string().min(1).max(100);
const lat = z.number().min(-90).max(90);
const lon = z.number().min(-180).max(180);

/** What someone looks at on the map (ADR 0037). */
export const LookSchema = z.object({
  bodyId: id,
  subject: z.string().max(20),
  lat,
  lon,
  metresPerPixel: z.number().positive(),
  selection: z.object({ kind: z.string().max(20), id }).nullable(),
});
export type Look = z.infer<typeof LookSchema>;

export const ColleagueSchema = z.object({
  user: z.string(),
  name: z.string().nullable(),
  /** Null while on no body: the system's view. */
  look: LookSchema.nullable(),
});
export type Colleague = z.infer<typeof ColleagueSchema>;

/** `POST /api/team/live`: says where one is, and asks what the others do. */
export const TeamLiveRequestSchema = z.object({
  /** One reads without being seen. What one does stays in the journal. */
  discreet: z.boolean().default(false),
  look: LookSchema.nullable(),
  /** The last change known; none on the first call. */
  after: z
    .string()
    .regex(/^\d{1,18}$/)
    .nullable(),
});
export type TeamLiveRequest = z.infer<typeof TeamLiveRequestSchema>;

export const TeamLiveSchema = z.object({
  /** The others, not oneself. */
  people: z.array(ColleagueSchema),
  /** What they changed since `after`, the newest first, in the sections one may read. */
  news: z.array(JournalEntrySchema),
  /** The last change of all, to give as `after`. */
  last: z.string(),
});
export type TeamLive = z.infer<typeof TeamLiveSchema>;

export const NOTE_MAX = 280;
export const NewTeamNoteSchema = z.object({
  bodyId: id,
  lat,
  lon,
  text: z.string().trim().min(1).max(NOTE_MAX),
});
export type NewTeamNote = z.infer<typeof NewTeamNoteSchema>;
export const TeamNoteSchema = NewTeamNoteSchema.extend({
  id: z.string(),
  user: z.string(),
  name: z.string().nullable(),
  at: z.iso.datetime(),
});
export type TeamNote = z.infer<typeof TeamNoteSchema>;
export const TeamNotesSchema = z.object({ notes: z.array(TeamNoteSchema) });

/** The header by which a write says up to which change its author had seen. */
export const SEEN_HEADER = 'x-seen-change';
/** With `CHANGED_MEANWHILE`: what someone else did to the same thing since. */
export const ChangedMeanwhileSchema = z.object({ change: JournalEntrySchema });
