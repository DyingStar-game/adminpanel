/** The colour of each body on the game's own star map (`map_color` of its scene). */
import { keep } from './game.mjs';
import { bodyScenes } from './systems.mjs';

const hex = (share) =>
  Math.round(Number(share) * 255)
    .toString(16)
    .padStart(2, '0');
const colors = Object.fromEntries(
  bodyScenes.flatMap(([body, scene]) => {
    const color = /^map_color = Color\(([^)]+)\)$/m.exec(scene)?.[1];
    return color ? [[body, `#${color.split(',').slice(0, 3).map(hex).join('')}`]] : [];
  }),
);
keep('Body colours', 'apps/nebula/src/lib/mapColors.json', colors);
