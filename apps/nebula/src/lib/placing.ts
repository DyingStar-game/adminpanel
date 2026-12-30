import { addScaled, basisFromEuler, type Item, type V } from '@dyingstar-admin/schemas';
import {
  moveOnBody,
  placeOnBody,
  spawnHeightFor,
  turned,
  type ParentFrame,
  type SpawnPreset,
} from '@/lib/spawn';
import { groundDistance, type Mark } from './marks';
import type { Selection } from '~/stores/view';

/** Something being placed: nowhere until the ground is clicked. */
export interface Placing {
  /** What is there already, moved or copied; or a new thing. */
  act: 'move' | 'copy' | 'new';
  /** What is moved or copied; null for a new thing. */
  of: Selection | null;
  name: string;
  /** What a new thing is made of. */
  scene?: { scenename: string; objectType: string };
  at: V | null;
  /** Degrees to its right. */
  turn: number;
  /** Metres added over the ground, which is only guessed. */
  lift: number;
}

/** Nothing decided yet about where. */
export const NOWHERE = { at: null, turn: 0, lift: 0 } as const;

/** The closest thing on the ground: the relief of the game is not known here, its height is. */
export function groundUnder(marks: readonly Mark[], at: V, radius: number, except?: string) {
  let best: { altitude: number; distance: number } | null = null;
  for (const { id, at: there, altitude } of marks) {
    if (altitude === undefined || id === except) continue;
    const distance = groundDistance(there, at, radius);
    if (!best || distance < best.distance) best = { altitude, distance };
  }
  return best;
}

/** Where a thing would stand, upright, turned and lifted as asked. */
export function placement(
  { at, turn, lift, scene }: Pick<Placing, 'at' | 'turn' | 'lift' | 'scene'>,
  bodyId: string,
  ground: number,
  item: Item | null,
  frame: ParentFrame | null,
): SpawnPreset | null {
  if (!at) return null;
  const height = ground + spawnHeightFor(item?.object_type ?? scene?.objectType) + lift;
  return turned(
    item
      ? moveOnBody(item, bodyId, at, height, frame ?? undefined)
      : placeOnBody(bodyId, at, height),
    turn,
  );
}

/** Where it looks: its −Z, as the game has it. */
export function facingOf({ rotation }: SpawnPreset): V {
  const [, , back] = basisFromEuler(rotation);
  return addScaled([0, 0, 0], back, -1);
}
