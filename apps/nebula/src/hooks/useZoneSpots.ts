import { useMemo } from 'react';
import { useZones } from '@/hooks/useLaws';
import { zoneSpots, type ZoneSpot } from '~/lib/zones';
import { useView } from '~/stores/view';
import { useAccess } from './useAccess';
import type { World } from './useWorld';

const NONE: ZoneSpot[] = [];

/** The middle of every village, by its id. */
export const useCentres = ({ marks }: Pick<World, 'marks'>) =>
  useMemo(
    () => new Map(marks.filter((m) => m.kind === 'village').map((m) => [m.id, m.at])),
    [marks],
  );

/** The zones to show on the ground: only while someone looks at them, or draws one. */
export function useZoneSpots(world: World, bodyRadius: number): ZoneSpot[] {
  const looking = useView((s) => s.desk === 'zones' || s.selection?.kind === 'zone');
  const drawing = useView((s) => s.drawing);
  const reads = useAccess()({ service: 'law', permission: 'law.write' });
  const { data } = useZones(looking && reads);
  const centres = useCentres(world);
  return useMemo(() => {
    if (!bodyRadius) return NONE;
    const spots = looking && data ? zoneSpots(data.items, centres, bodyRadius) : NONE;
    if (!drawing) return spots;
    // What is being drawn shows whatever it is for.
    const { id, name, at, radiusM } = drawing;
    return [
      ...spots.filter((z) => z.id !== id),
      ...(at ? [{ id: id ?? 'draft', name, at, radiusM: radiusM || 0, drawn: true }] : []),
    ];
  }, [looking, data, centres, bodyRadius, drawing]);
}
