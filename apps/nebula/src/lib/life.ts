import type { VillageLife } from '@dyingstar-admin/contracts/universesimulator';
import type { NebulaText } from '~/i18n';
import { readable } from './words';

export type Notable = VillageLife['notables'][number];
export type Post = VillageLife['posts'][number];
type Day = VillageLife['days'][number];

const MOVES = ['births', 'deaths', 'arrivals', 'departures'] as const;

/** Who came and who went over these days, all together. */
export const movesOf = (days: readonly Day[]) =>
  Object.fromEntries(
    MOVES.map((move) => [move, days.reduce((sum, day) => sum + day[move], 0)]),
  ) as Record<(typeof MOVES)[number], number>;

/** Whole years, as one says an age. */
export const ageOf = (notable: Pick<Notable, 'bornYears'>, years: number) =>
  Math.max(0, Math.floor(years - notable.bornYears));

const KNOWN_POSTS = ['mayor', 'merchant', 'storekeeper'] as const;

/** A post in the viewer's language, numbered when there are several; a new one as the game says it. */
export function postText(n: NebulaText, post: string): string {
  const [, kind = post, slot] = /^(.*?)(?:_(\d+))?$/.exec(post) ?? [];
  const known = KNOWN_POSTS.find((p) => p === kind);
  const name = known ? n(`folk.posts.${known}`) : readable(kind);
  return slot ? `${name} ${slot}` : name;
}

/** How strong a character is, when the simulation tells: 0 to 1. */
export const characterOf = ({ traits }: Pick<Notable, 'traits'>) =>
  typeof traits.character === 'number' ? traits.character : null;
