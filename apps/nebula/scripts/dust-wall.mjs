/** The wall of dust an admin calls in the game: its warning, its speed, its size, its shape. */
import { find, keep, read } from './game.mjs';

const FOLDERS = {
  wall: 'scenes/_universe/environment/weather/forced_dust_wall.gd',
  relief: 'scenes/planet/weather/weather_relief.gd',
};
const [wall, relief] = [read(FOLDERS.wall), read(FOLDERS.relief)];
const number = (source, name) =>
  Number(find(source, new RegExp(`^const ${name} := ([\\d.]+)$`, 'm'), name));
const vector = (name) =>
  find(relief, new RegExp(`^const ${name} := Vector\\d\\(([^)]+)\\)$`, 'm'), name)
    .split(',')
    .map(Number);

// the simulator's `src/events/dust_walls.rs` works these out as the game does: were a formula to change, new numbers
// alone would place the wall wrong.
const FORMULAS = [
  [relief, 'depth_m * (WALL_WANDER.x * (0.6 * sin(along_m / WALL_WANDER_M.x + 1.3)'],
  [
    relief,
    '+ 0.4 * sin(along_m / WALL_WANDER_M.y + 4.1)) + WALL_WANDER.y * sin(along_m / WALL_WANDER_M.z + 0.7))',
  ],
  [wall, 'return SPEED_M_S * LEAD_S + _lead_share() * depth'],
  [wall, 'return (LEAD_S * (1.0 + grows) + trail * WeatherRelief.WALL_DEPTH_M / SPEED_M_S)'],
  [wall, '/ (1.0 + grows - trail * WeatherRelief.WALL_SPREAD)'],
];
for (const [source, formula] of FORMULAS) {
  if (!source.includes(formula)) {
    throw new Error(`The game places its wall of dust another way now: look for "${formula}".`);
  }
}

keep('Wall of dust', '../services/universesimulator/src/events/dust_wall.json', {
  scene: find(wall, /^const SCENE := "res:\/\/([^"]+)"$/m, 'SCENE'),
  type: find(wall, /^const TYPE_NAME := "(\w+)"$/m, 'TYPE_NAME'),
  leadS: number(wall, 'LEAD_S'),
  speed: number(wall, 'SPEED_M_S'),
  length: number(wall, 'LENGTH_M'),
  height: number(wall, 'HEIGHT_M'),
  passedMarginS: number(wall, 'PASSED_MARGIN_S'),
  calm: number(wall, 'CALM_M_S'),
  riseS: number(relief, 'WALL_RISE_S'),
  depth: number(relief, 'WALL_DEPTH_M'),
  spread: number(relief, 'WALL_SPREAD'),
  tailDepths: number(relief, 'WALL_TAIL_DEPTHS'),
  wander: vector('WALL_WANDER'),
});
