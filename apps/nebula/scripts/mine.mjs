/**
 * How the game plans its mines: the settings of the plan, and a few plans of the game's own code for
 * the tests (`mine_export.gd`). `src/mine/plan.ts` follows `mine_layout.gd`: a change there is to be
 * brought over, and the samples tell whether it was.
 *
 * It takes Godot, and only when the game's files below changed: give it as GODOT_BIN.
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

const HOME = 'apps/nebula/src/mine';
const MINES = 'scenes/_universe/structures/industrial/mines/shaft';
const sources = Object.fromEntries(
  [`${MINES}/mine_layout.gd`, `${MINES}/mine_site.tscn`].map((file) => [
    file,
    createHash('sha256').update(read(file)).digest('hex').slice(0, 16),
  ]),
);
const known = (() => {
  try {
    return JSON.parse(readFileSync(join(root, HOME, 'sources.json'), 'utf8'));
  } catch {
    return {};
  }
})();
const moved = Object.keys(sources).filter((file) => known[file] !== sources[file]);

if (moved.length === 0) {
  console.log('Mines: up to date');
} else if (process.argv.includes('--check')) {
  keep('Mines', `${HOME}/sources.json`, sources);
} else if (!process.env.GODOT_BIN) {
  console.error(`Mines: ${moved.length} files of the game changed; give Godot as GODOT_BIN.`);
  process.exitCode = 1;
} else {
  const folder = mkdtempSync(join(tmpdir(), 'nebula-mine-'));
  const [settings, samples] = ['mine.json', 'samples.json'].map((name) => join(folder, name));
  const script = fileURLToPath(new URL('mine_export.gd', import.meta.url));
  const args = ['--headless', '--path', game, '--script', script, '--', settings, samples];
  const env = { ...process.env, XDG_DATA_HOME: folder };
  const { status, stderr } = spawnSync(process.env.GODOT_BIN, args, { env, timeout: 300_000 });
  if (status !== 0) throw new Error(`Godot could not read the mines:\n${stderr}`);
  const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
  keep('Mine settings', `${HOME}/settings.json`, json(settings));
  keep('Mine samples', `${HOME}/samples.json`, json(samples), { compact: true });
  keep('Mine sources', `${HOME}/sources.json`, sources);
  rmSync(folder, { recursive: true, force: true });
}
