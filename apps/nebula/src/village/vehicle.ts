import { upright, type Solid } from './kit';
import VEHICLES from './vehicles.json';

interface Size {
  min: number[];
  max: number[];
  seats: Record<string, number[]>;
}
const SIZES: Record<string, Size> = VEHICLES;
const PAINT = '#d9a521';
const DARK = '#2b2d30';
const STEEL = '#6c6f73';
const WHEEL = { width: 0.3, across: 0.6 };
/** The cab, from the front. Open above its doors: who sits in it is seen. */
const CAB = { length: 1.5, doors: 0.55, post: 0.08 };
const BED = { walls: 0.4, thick: 0.08 };
/** Metres above the ground of what one sits on. */
export const SEAT_UP = WHEEL.across + 0.2;

/** Where the occupant of a seat sits, across and along the vehicle; none for an unknown seat. */
export const seatOf = (scene: string, seat: string): readonly number[] | undefined =>
  SIZES[scene]?.seats[seat];

const box = (
  tone: string,
  at: readonly [number, number, number],
  size: readonly [number, number, number],
): Solid => ({ shape: 'box', tone, matrix: upright(at, size) });

/** A vehicle of the game at its true size, its wheels on the ground; none for another scene. */
export function vehicleOf(scene: string): readonly Solid[] | null {
  const size = SIZES[scene];
  if (!size) return null;
  const [left = 0, low = 0, front = 0] = size.min;
  const [right = 0, high = 0, back = 0] = size.max;
  const [width, height, length] = [right - left, high - low, back - front];
  const [x, z] = [(left + right) / 2, (front + back) / 2];
  const deck = WHEEL.across;
  const deckTop = SEAT_UP;
  const inner = width - WHEEL.width * 2;
  const cabEnd = front + CAB.length;
  const sides = [left + BED.thick / 2, right - BED.thick / 2] as const;
  return [
    box(DARK, [x, deck, z], [inner, 0.4, length]),
    ...[front + WHEEL.across, back - WHEEL.across].flatMap((axle) =>
      [left + WHEEL.width / 2, right - WHEEL.width / 2].map((side) =>
        box(DARK, [side, WHEEL.across / 2, axle], [WHEEL.width, WHEEL.across, WHEEL.across]),
      ),
    ),
    // The nose and the doors.
    box(PAINT, [x, deckTop + CAB.doors / 2, front + BED.thick], [width, CAB.doors, BED.thick * 2]),
    box(PAINT, [x, deckTop + CAB.doors / 2, cabEnd], [width, CAB.doors, BED.thick]),
    ...sides.map((side) =>
      box(
        PAINT,
        [side, deckTop + CAB.doors / 2, front + CAB.length / 2],
        [BED.thick, CAB.doors, CAB.length],
      ),
    ),
    ...sides.flatMap((side) =>
      [front + CAB.post, cabEnd].map((end) =>
        box(DARK, [side, (deckTop + height) / 2, end], [CAB.post, height - deckTop, CAB.post]),
      ),
    ),
    // The bed.
    box(STEEL, [x, deckTop, (cabEnd + back) / 2], [width, BED.thick, back - cabEnd]),
    ...sides.map((side) =>
      box(
        PAINT,
        [side, deckTop + BED.walls / 2, (cabEnd + back) / 2],
        [BED.thick, BED.walls, back - cabEnd],
      ),
    ),
    box(PAINT, [x, deckTop + BED.walls / 2, back - BED.thick / 2], [width, BED.walls, BED.thick]),
  ];
}
