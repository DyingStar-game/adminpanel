import type { Permission } from '@dyingstar-admin/schemas';

/** Sections of the panel by the start of their address; persistence's explorer has the rest. */
const SECTIONS = [
  ['/import', 'import'],
  ['/moderation', 'moderation'],
  ['/players', 'players'],
  ['/organisations', 'organisations'],
  ['/economy', 'economy'],
  ['/simulation', 'simulation'],
  ['/npcs', 'npcs'],
  ['/missions', 'missions'],
  ['/laws', 'laws'],
  ['/exploration', 'placeNames'],
] as const;
export type SectionId = (typeof SECTIONS)[number][1] | 'explorer';

export const sectionOf = (pathname: string): SectionId =>
  // `/explorer` starts as `/exploration` does, not the other way round.
  SECTIONS.find(([start]) => pathname.startsWith(start))?.[1] ?? 'explorer';

const persistence = { permission: 'persistence.read', deniedKey: 'session.noReadRight' } as const;
const social = { permission: 'social.moderate', deniedKey: 'moderation.forbidden' } as const;

/**
 * The right each section needs, and what to say without it: its pages say so instead of failing
 * call by call. The Exploration section reads persistence, as the explorer.
 */
export const SECTION_ACCESS = {
  explorer: persistence,
  import: persistence,
  placeNames: persistence,
  moderation: social,
  players: social,
  organisations: social,
  economy: { permission: 'economie.dashboard', deniedKey: 'moderation.forbidden' },
  simulation: { permission: 'simulation.view', deniedKey: 'simulation.forbidden' },
  missions: { permission: 'mission.read', deniedKey: 'missions.forbidden' },
  laws: { permission: 'law.write', deniedKey: 'laws.forbidden' },
  npcs: { permission: 'npc.view', deniedKey: 'npcs.forbidden' },
} as const satisfies Record<SectionId, { permission: Permission; deniedKey: string }>;
