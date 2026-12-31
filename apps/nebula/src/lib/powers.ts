import type { PoliticalEntityType } from '@dyingstar-admin/contracts/social';
import { POLITICAL_LEVELS } from '@/lib/organisations';

export type PoliticalLevel = PoliticalEntityType;

/** A political entity of any level: commune, agglomeration, department, region, country, federation. */
export interface Power {
  id: string;
  name: string;
  level: PoliticalLevel;
  parentId: string | null;
}

const order = (level: PoliticalLevel) => POLITICAL_LEVELS.indexOf(level);

/**
 * Who belongs to whom. Levels may be skipped (a commune straight under a federation) and an
 * entity may stand alone: nothing here expects a full ladder.
 */
export class Hierarchy {
  private readonly rank: Map<string, number>;
  private readonly byId: Map<string, Power>;
  private readonly below = new Map<string, Power[]>();
  /** Levels that exist in this universe, lowest first. */
  readonly levels: readonly PoliticalLevel[];

  constructor(readonly powers: readonly Power[]) {
    this.byId = new Map(powers.map((p) => [p.id, p]));
    for (const power of powers) {
      if (!power.parentId) continue;
      const siblings = this.below.get(power.parentId);
      if (siblings) siblings.push(power);
      else this.below.set(power.parentId, [power]);
    }
    this.rank = new Map(
      powers
        .map((p) => p.id)
        .sort()
        .map((id, i) => [id, i]),
    );
    const present = new Set(powers.map((p) => p.level));
    this.levels = POLITICAL_LEVELS.filter((l) => present.has(l));
  }

  get(id: string | null | undefined): Power | undefined {
    return id ? this.byId.get(id) : undefined;
  }

  /** A colour of its own for each power, the same on the map and in the list. */
  color(id: string): string {
    const rank = this.rank.get(id) ?? 0;
    // The golden angle keeps two powers that follow each other far apart on the wheel.
    const hue = (28 + rank * 137.508) % 360;
    return `hsl(${hue.toFixed(0)} 62% ${rank % 2 ? 66 : 58}%)`;
  }

  children(id: string): readonly Power[] {
    return this.below.get(id) ?? [];
  }

  /** A power, then each one above it, up to the top. */
  chain(id: string | null | undefined): Power[] {
    const chain: Power[] = [];
    // `social` refuses cycles; a stale copy must not hang the page all the same.
    for (let p = this.get(id); p && !chain.includes(p); p = this.get(p.parentId)) chain.push(p);
    return chain;
  }

  /** Who holds a place seen from a level: the highest power over it that is not above that level. */
  at(id: string | null | undefined, level: PoliticalLevel): Power | undefined {
    const chain = this.chain(id);
    return chain.findLast((p) => order(p.level) <= order(level)) ?? chain[0];
  }
}

/** Highest level first, then by name: ARES before its communes. */
export const byRank = (a: Power, b: Power) =>
  order(b.level) - order(a.level) || a.name.localeCompare(b.name, undefined, { numeric: true });

/** Metres per pixel at which the lowest level gives way, and the one where only the highest is left. */
const NEAREST = 150;
const FARTHEST = 6000;

/** The level read at a zoom: communes from close, the highest from afar, the others in between. */
export function levelAtZoom(
  levels: readonly PoliticalLevel[],
  metresPerPixel: number,
): PoliticalLevel | null {
  const last = levels.length - 1;
  if (last <= 0) return levels[0] ?? null;
  if (metresPerPixel <= NEAREST) return levels[0] ?? null;
  const way = Math.log(metresPerPixel / NEAREST) / Math.log(FARTHEST / NEAREST);
  return levels[Math.min(last, 1 + Math.floor(way * last))] ?? null;
}
