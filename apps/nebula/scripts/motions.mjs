/** How each body turns and goes round, as the game counts it: its days, its seasons, its sun. */
import { find, keep, read } from './game.mjs';
import { bodyScenes } from './systems.mjs';

const BODY = read('scenes/planet/planet_body.gd');
const ORBIT = read('scenes/planet/kepler_orbit.gd');
const constant = (source, name) =>
  Number(find(source, new RegExp(`^const ${name} := ([\\d.e+-]+)`, 'm'), name));
// `src/lib/sky.ts` works these out as the game does: other formulas would need another look.
for (const [source, formula] of [
  [BODY, 'Basis(Vector3.BACK, deg_to_rad(axial_tilt_deg)) * Basis(Vector3.UP, turns * TAU)'],
  [BODY, 'return fposmod(ahead / TAU + 0.5, 1.0) * rotation_period_hours * 3600.0'],
  [ORBIT, '_mean_motion = sqrt(mu / pow(_semi_major_axis_m, 3.0))'],
  [ORBIT, 'return _basis * Vector3(xp, 0.0, zp)'],
])
  if (!source.includes(formula))
    throw new Error(`The game moves its bodies another way now: look for "${formula}".`);

const au = constant(ORBIT, 'AU_M') / constant(BODY, 'DISTANCE_FACTOR');
const [gravity, earth] = [constant(ORBIT, 'G'), constant(BODY, 'MASS_EARTH')];

const motions = Object.fromEntries(
  bodyScenes.flatMap(([body, scene]) => {
    const number = (name) =>
      Number(new RegExp(`^${name} = ([-\\d.e+]+)$`, 'm').exec(scene)?.[1] ?? 0);
    const ends = [number('orbit_periapsis_au'), number('orbit_apoapsis_au')].map((n) => n * au);
    const hours = number('rotation_period_hours');
    if (!hours && !ends[1]) return [];
    const [near, far] = [Math.min(...ends), Math.max(...ends)];
    const mass = number('orbit_primary_mass_kg') + number('orbit_mass_earths') * earth;
    const orbit = far > 0 && {
      size: (near + far) / 2,
      stretch: (far - near) / (far + near),
      /** Radians a second, on average. */
      pace: Math.sqrt((gravity * mass) / ((near + far) / 2) ** 3),
      start: number('orbit_mean_anomaly_deg'),
      node: number('orbit_ascending_node_deg'),
      lean: number('orbit_inclination_deg'),
      nearest: number('orbit_arg_periapsis_deg'),
    };
    return [[body, { hours, tilt: number('axial_tilt_deg'), ...(orbit ? { orbit } : {}) }]];
  }),
);
keep('Days and orbits', 'apps/nebula/src/lib/motions.json', motions);
