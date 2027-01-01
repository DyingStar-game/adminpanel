/**
 * What the crowd of a village lives by: its places and its streets, worked out by the game's own
 * code (`crowd_export.gd`), with a few citizens as the game places them, for the tests.
 *
 * It takes Godot, and only when one of the game's files below changed: give it as GODOT_BIN.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import console from 'node:console';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { game, keep, read, root } from './game.mjs';

const CROWD = 'scenes/_universe/characters/crowd';
const HOME = 'apps/nebula/src/crowd';
const kit = JSON.parse(readFileSync(join(root, 'apps/nebula/src/village/kit.json'), 'utf8'));
const layouts = Object.keys(kit.layouts);
// `src/crowd/plan.ts` follows the first ones line by line: a change there is to be brought over.
const FILES = [
  ...['plan', 'status', 'routes', 'places', 'floors', 'rules', 'alert', 'shelters'].map(
    (n) => `${CROWD}/crowd_${n}.gd`,
  ),
  ...layouts,
];
const sources = Object.fromEntries(
  FILES.map((file) => [file, createHash('sha256').update(read(file)).digest('hex').slice(0, 16)]),
);
const known = (() => {
  try {
    return JSON.parse(readFileSync(join(root, HOME, 'sources.json'), 'utf8'));
  } catch {
    return {};
  }
})();
const moved = FILES.filter((file) => known[file] !== sources[file]);

if (moved.length === 0) {
  console.log('Crowd: up to date');
} else if (process.argv.includes('--check')) {
  keep('Crowd', `${HOME}/sources.json`, sources);
} else if (!process.env.GODOT_BIN) {
  console.error(`Crowd: ${moved.length} files of the game changed; give Godot as GODOT_BIN.`);
  process.exitCode = 1;
} else {
  const folder = mkdtempSync(join(tmpdir(), 'nebula-crowd-'));
  const [plans, samples] = ['layouts.json', 'samples.json'].map((name) => join(folder, name));
  const script = fileURLToPath(new URL('crowd_export.gd', import.meta.url));
  const args = ['--headless', '--path', game, '--script', script, '--', plans, samples, ...layouts];
  // Godot keeps its settings and logs apart from the player's.
  const env = { ...process.env, XDG_DATA_HOME: folder };
  const { status, stderr } = spawnSync(process.env.GODOT_BIN, args, { env, timeout: 300_000 });
  if (status !== 0) throw new Error(`Godot could not read the crowd:\n${stderr}`);
  const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
  keep('Crowd', `${HOME}/layouts.json`, json(plans), { compact: true });
  keep('Crowd samples', `${HOME}/samples.json`, json(samples), { compact: true });
  keep('Crowd sources', `${HOME}/sources.json`, sources);
  rmSync(folder, { recursive: true, force: true });
}
