/** The point nearest to an hour, on a curve of the past or of the days to come. */
export const pointAt = <P extends { hour: number }>(points: P[], hour: number): P | undefined =>
  points.reduce<P | undefined>(
    (best, p) => (!best || Math.abs(p.hour - hour) < Math.abs(best.hour - hour) ? p : best),
    undefined,
  );
