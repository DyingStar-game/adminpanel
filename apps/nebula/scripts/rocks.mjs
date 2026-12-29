/**
 * The colours of the game's rocks, and the rock each body is made of where no zone names another.
 */
import { keep, read } from './game.mjs';
import { bodyScenes } from './systems.mjs';

const { rocks } = JSON.parse(read('assets/_universe/_shared/materials/rocks.json'));
const colors = Object.fromEntries(
  Object.entries(rocks).flatMap(([name, rock]) =>
    rock.colors?.length === 2 ? [[name, rock.colors.map((c) => c.toLowerCase())]] : [],
  ),
);

// A body has a default rock when its scene says so (`PlanetData.default_rock`).
const usual = /@export var corundum_default_rock: String = "(\w+)"/.exec(
  read('scenes/planet/planet_data.gd'),
)?.[1];
const bodies = Object.fromEntries(
  bodyScenes.flatMap(([body, scene]) => {
    if (!/^corundum_default_biome = true$/m.test(scene)) return [];
    const rock = /^corundum_default_rock = "(\w+)"$/m.exec(scene)?.[1] ?? usual;
    return rock && colors[rock] ? [[body, rock]] : [];
  }),
);
keep('Rocks', 'apps/nebula/src/lib/rocks.json', { colors, bodies });
