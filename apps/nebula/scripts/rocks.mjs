/**
 * The colours of the game's rocks, and the rock each body is made of where no zone names another.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { game, keep, read } from './game.mjs';
import { meanColor } from './png.mjs';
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
// The rocks to mine: how large each scene is, from its model and the scale the scene gives it.
const ROCKS = 'environment/terrain/rocks';
/** Of each size: the file of its model, and its name in it. */
const MODELS = {
  sm: ['rock_mining', 'rock_test_01'],
  md: ['rocks', 'medium_rock'],
  lg: ['rocks', 'large_rock'],
};
const sizes = Object.fromEntries(
  Object.entries(MODELS).map(([size, [file, name]]) => {
    const bytes = readFileSync(join(game, `assets/_universe/${ROCKS}/${file}.glb`));
    const model = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'));
    const node = model.nodes.find((n) => n.name === name);
    const { POSITION } = model.meshes[node.mesh].primitives[0].attributes;
    const { min, max } = model.accessors[POSITION];
    const path = `scenes/_universe/${ROCKS}/rock_mining_${size}.tscn`;
    const mesh = /name="CSGMesh3D"[^[]*?transform = Transform3D\(([\d.]+)/.exec(read(path));
    const scale = (node.scale?.[0] ?? 1) * Number(mesh?.[1] ?? 1);
    return [path, max.map((v, i) => Number(((v - min[i]) * scale).toFixed(2)))];
  }),
);

// What rocks hold: the mean colour of each mineral of the game's registry.
const local = (path) => path.replace(/^res:\/\//, '');
const registry = read(`scenes/_universe/${ROCKS}/mineral_registry.gd`);
const minerals = Object.fromEntries(
  [...registry.matchAll(/preload\("([^"]*_mineraldef\.tres)"\)/g)].flatMap(([, path]) => {
    const def = read(local(path));
    const id = /^id = &"(\w+)"/m.exec(def)?.[1];
    const texture = /^albedo_tex = ExtResource\("(\w+)"\)/m.exec(def)?.[1];
    const file = new RegExp(`path="([^"]*)" id="${texture}"`).exec(def)?.[1];
    if (!id || !file?.endsWith('.png')) return [];
    return [[id, meanColor(readFileSync(join(game, local(file))))]];
  }),
);

keep('Rocks', 'apps/nebula/src/lib/rocks.json', { colors, bodies, sizes, minerals });
