import type { LawZone } from '@dyingstar-admin/contracts/law';
import { dot, normalize, type V } from '@dyingstar-admin/schemas';
import { groundAxes } from './weather';

/** A zone of the laws where it is on the ground. */
export interface ZoneSpot {
  id: string;
  name: string;
  at: V;
  radiusM: number;
  /** Drawn by someone; otherwise the game made it, and nobody moves it. */
  drawn: boolean;
}

/** A zone being drawn: nowhere until the ground is clicked. */
export interface ZoneDraft {
  /** The zone moved; null for a new one. */
  id: string | null;
  name: string;
  at: V | null;
  radiusM: number;
}

/** The smallest the service takes (metres). */
export const LEAST_RADIUS_M = 2;

type Centres = ReadonlyMap<string, V>;

/** Where the zones are: each is told from the middle of its village, in metres east and north. */
export function zoneSpots(
  zones: readonly LawZone[],
  centres: Centres,
  bodyRadius: number,
): ZoneSpot[] {
  return zones.flatMap(({ id, name, placeId, eastM, northM, radiusM, drawn }) => {
    const centre = centres.get(placeId);
    if (!centre) return [];
    const { east, north } = groundAxes(centre);
    const [e, m] = [eastM / bodyRadius, northM / bodyRadius];
    const at = normalize([
      centre[0] + east[0] * e + north[0] * m,
      centre[1] + east[1] * e + north[1] * m,
      centre[2] + east[2] * e + north[2] * m,
    ]);
    return at ? [{ id, name, at, radiusM, drawn }] : [];
  });
}

/** The village a point belongs to, and how far from its middle; null out of all of them. */
export function placeUnder(
  at: V,
  places: readonly { placeId: string; radiusM: number }[],
  centres: Centres,
  bodyRadius: number,
) {
  let best: { placeId: string; eastM: number; northM: number; away: number } | null = null;
  for (const { placeId, radiusM } of places) {
    const centre = centres.get(placeId);
    if (!centre || dot(centre, at) <= 0) continue;
    const { east, north } = groundAxes(centre);
    const [eastM, northM] = [dot(at, east) * bodyRadius, dot(at, north) * bodyRadius];
    const away = Math.hypot(eastM, northM);
    if (away <= radiusM && (!best || away < best.away))
      best = { placeId, eastM: Math.round(eastM), northM: Math.round(northM), away };
  }
  return best;
}
