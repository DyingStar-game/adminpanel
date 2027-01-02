import { groundDistance, type Mark } from './marks';

/** Further than this from a mine, one is not down it (metres): its longest galleries, and some. */
const REACH = 600;
/** This close to the depth of a level, one is on it: levels lie 60 m apart at least. */
const NEAR = 25;

/**
 * With one level of the mines chosen, the people of the other levels, and of the ground above them,
 * are taken off the map; everyone away from a mine stays.
 */
export function onLevel(
  marks: readonly Mark[],
  floor: number | null,
  depths: readonly number[],
  radius: number,
): readonly Mark[] {
  const level = floor === null ? undefined : depths[floor];
  if (level === undefined) return marks;
  const mines = marks.filter((m) => m.objectType === 'mine');
  return marks.filter((m) => {
    if (m.kind !== 'npc' && m.kind !== 'player') return true;
    const mine = mines.find((each) => groundDistance(each.at, m.at, radius) < REACH);
    if (mine?.height === undefined || m.height === undefined) return true;
    return Math.abs(mine.height - m.height - level) < NEAR;
  });
}
