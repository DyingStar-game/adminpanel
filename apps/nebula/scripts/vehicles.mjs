/**
 * How large each vehicle of the game is: the box around its model, in the vehicle's own frame
 * (metres; front towards -z). Read from the model itself, as the scene places it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Buffer } from 'node:buffer';
import { find, game, keep, read } from './game.mjs';

const FOLDER = 'scenes/_universe/vehicles/ground/trucks';

/** The box around every mesh of a `.glb`, but its collision ones. */
function boxOf(path) {
  const file = readFileSync(join(game, path));
  if (file.toString('ascii', 0, 4) !== 'glTF')
    throw new Error(`${path} is no model here (git lfs pull?).`);
  const model = JSON.parse(Buffer.from(file.subarray(20, 20 + file.readUInt32LE(12))).toString());
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const walk = (index, above) => {
    const node = model.nodes[index];
    const place = times(above, matrixOf(node));
    if (node.mesh !== undefined && !node.name?.startsWith('col')) {
      for (const { attributes } of model.meshes[node.mesh].primitives) {
        const bounds = model.accessors[attributes.POSITION];
        for (let corner = 0; corner < 8; corner++) {
          const v = [0, 1, 2].map((i) => bounds[(corner >> i) & 1 ? 'max' : 'min'][i]);
          for (let r = 0; r < 3; r++) {
            const at = place[r][0] * v[0] + place[r][1] * v[1] + place[r][2] * v[2] + place[r][3];
            min[r] = Math.min(min[r], at);
            max[r] = Math.max(max[r], at);
          }
        }
      }
    }
    for (const child of node.children ?? []) walk(child, place);
  };
  const identity = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => Number(r === c)));
  for (const root of model.scenes[0].nodes) walk(root, identity);
  return { min, max };
}

function matrixOf({ matrix, translation = [0, 0, 0], rotation = [0, 0, 0, 1], scale = [1, 1, 1] }) {
  if (matrix) return [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => matrix[c * 4 + r]));
  const [x, y, z, w] = rotation;
  const turn = [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
  ];
  return [
    ...turn.map((row, r) => [...row.map((v, c) => v * scale[c]), translation[r]]),
    [0, 0, 0, 1],
  ];
}

const times = (a, b) =>
  a.map((row) => b[0].map((_, c) => row.reduce((sum, v, k) => sum + v * b[k][c], 0)));

/** Where one sits in each seat, across and along the vehicle, under the names the game saves. */
function seatsOf(scene) {
  const at = (node) =>
    new RegExp(`\\[node ${node}[^\n]*\\]\ntransform = Transform3D\\(([^)]*)\\)`, 'g');
  const origin = (numbers) => numbers.split(',').slice(9).map(Number);
  const seats = {};
  for (const [, seat, numbers] of scene.matchAll(
    at('name="(Seat\\w+)" type="Area3D" parent="\\."'),
  )) {
    const point = find(
      scene,
      new RegExp(at(`name="SitPoint" type="Marker3D" parent="${seat}"`).source),
      `where one sits in ${seat}`,
    );
    const [x, , z] = origin(numbers).map((v, i) => Math.round((v + origin(point)[i]) * 100) / 100);
    seats[seat.replace(/(?<=.)[A-Z]/g, (c) => `_${c}`).toLowerCase()] = [x, z];
  }
  return seats;
}

const vehicles = {};
for (const name of readdirSync(join(game, FOLDER)).filter((f) => f.endsWith('.tscn'))) {
  const scene = read(`${FOLDER}/${name}`);
  // A part of a vehicle has no model of its own in this group.
  const model =
    /\[node name="Model"[^\]]*groups=\["vehicle_model"\][^\]]*instance=ExtResource\("([^"]+)"\)\]\ntransform = Transform3D\(([^)]*)\)/.exec(
      scene,
    );
  if (!model) continue;
  const path = find(
    scene,
    new RegExp(`path="res://([^"]+\\.glb)" id="${model[1]}"`),
    `the model of ${name}`,
  );
  const origin = model[2].split(',').slice(9).map(Number);
  const { min, max } = boxOf(path);
  const placed = (box) => box.map((v, i) => Math.round((v + origin[i]) * 100) / 100);
  vehicles[`${FOLDER}/${name}`] = { min: placed(min), max: placed(max), seats: seatsOf(scene) };
}
if (Object.keys(vehicles).length === 0)
  throw new Error('The game no longer says: which scenes are vehicles. Its step needs a look.');

keep('Vehicles', 'apps/nebula/src/village/vehicles.json', vehicles);
