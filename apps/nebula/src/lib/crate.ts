import { z } from 'zod';

/** Left on the ground this long, a crate is anybody's: the game's own rule (`ABANDONED_S`, s). */
const ABANDONED = 1800;

const id = z.string().min(1).optional().catch(undefined);
const seconds = z.number().positive().optional().catch(undefined);
const MissionSchema = z.object({ title: id }).optional().catch(undefined);
const ContentSchema = z.object({
  owner: id,
  carrier_id: id,
  stolen: z.object({ by: id, victim: id, at: seconds }).optional().catch(undefined),
  found: id,
  left_by: id,
  left_at: seconds,
  reserved_for: MissionSchema,
  for_mission: MissionSchema,
});

export type CrateEvent = 'stolen' | 'abandoned' | 'left' | 'found' | 'carried';
export interface CrateStory {
  owner?: string | undefined;
  /** The mission it is kept or carried for. */
  mission?: string | undefined;
  /** What became of it, the gravest first; `at` in milliseconds. */
  events: {
    what: CrateEvent;
    by?: string | undefined;
    victim?: string | undefined;
    at?: number | undefined;
  }[];
}

/**
 * What became of a crate, from what the game wrote on it. `kept`: it is in a vehicle or on a
 * shelf, where nothing is abandoned.
 */
export function crateStory(data: unknown, kept: boolean, now = Date.now()): CrateStory {
  const read = z.object({ content: ContentSchema }).safeParse(data);
  if (!read.success) return { events: [] };
  const { owner, stolen, found, left_by, left_at, carrier_id, ...c } = read.data.content;
  const events: CrateStory['events'] = [];
  if (stolen) {
    const at = stolen.at && stolen.at * 1000;
    events.push({ what: 'stolen', by: stolen.by, victim: stolen.victim, at });
  }
  if (left_at && !kept) {
    const abandoned = now / 1000 - left_at >= ABANDONED;
    events.push({ what: abandoned ? 'abandoned' : 'left', by: left_by, at: left_at * 1000 });
  }
  if (found) events.push({ what: 'found', by: found });
  if (carrier_id) events.push({ what: 'carried', by: carrier_id });
  return { owner, mission: c.for_mission?.title ?? c.reserved_for?.title, events };
}
