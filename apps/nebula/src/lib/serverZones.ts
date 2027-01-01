/**
 * The borders of a game server's zone on a planet: a zone is a box of the planet's frame, its border
 * where the faces of the box cut the ground.
 */
import { normalize, type V } from '@dyingstar-admin/schemas';
import type { ServerZone } from '@dyingstar-admin/contracts/universesimulator';

/** Points along each cut: a degree apart. */
const STEPS = 360;

const limits = ({ bounds }: ServerZone) =>
  bounds && [
    [bounds.min_x, bounds.max_x],
    [bounds.min_y, bounds.max_y],
    [bounds.min_z, bounds.max_z],
  ];

/** The border as runs of directions from the centre of a planet of that radius. */
export function borders(zone: ServerZone, radius: number): V[][] {
  const box = limits(zone);
  if (!box) return [];
  const runs: V[][] = [];
  box.forEach((pair, axis) => {
    for (const value of pair) {
      // A face beyond the planet cuts nothing.
      if (Math.abs(value) >= radius) continue;
      const circle = Math.sqrt(radius * radius - value * value);
      let run: V[] = [];
      for (let i = 0; i <= STEPS; i++) {
        const angle = (i / STEPS) * 2 * Math.PI;
        const point = [0, 0, 0] as V;
        point[axis] = value;
        point[(axis + 1) % 3] = Math.cos(angle) * circle;
        point[(axis + 2) % 3] = Math.sin(angle) * circle;
        const inside = box.every(
          ([low = 0, high = 0], other) =>
            other === axis || ((point[other] as number) >= low && (point[other] as number) <= high),
        );
        if (inside) run.push(normalize(point) ?? [0, 1, 0]);
        else if (run.length) {
          runs.push(run);
          run = [];
        }
      }
      if (run.length) runs.push(run);
    }
  });
  return runs;
}

/** Where a zone is named: over the middle of its box, as much of it as the planet fills. */
export function middleOf(zone: ServerZone, radius: number): V {
  const box = limits(zone);
  const middle = box?.map(
    ([low = 0, high = 0]) => (Math.max(low, -radius) + Math.min(high, radius)) / 2,
  ) as V | undefined;
  return (middle && normalize(middle)) ?? [0, 1, 0];
}
