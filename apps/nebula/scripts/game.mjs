/**
 * What every step of `sync-game.mjs` shares: the game's folder, how its files are read, and how a
 * result is compared with the one kept here, then written.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import console from 'node:console';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

export const root = fileURLToPath(new URL('../../..', import.meta.url));
const args = process.argv.slice(2);
/** Only tells what changed, and fails when something did. */
const checking = args.includes('--check');
export const game = args.find((a) => !a.startsWith('--')) ?? join(root, '..', 'DyingStar');
if (!existsSync(join(game, 'project.godot'))) {
  console.error(`No game in ${game}. Give its folder, the one with project.godot.`);
  process.exit(1);
}
export const read = (path) => readFileSync(join(game, path), 'utf8');

/** The value the game gives a constant or a property; the step stops when it is no longer there. */
export function find(source, pattern, what) {
  const found = pattern.exec(source)?.[1];
  if (found === undefined)
    throw new Error(`The game no longer says: ${what}. Its step needs a look.`);
  return found;
}

/** Names that came, went or changed between two versions, two levels down. */
function changes(before, after) {
  const flat = (data) =>
    new Map(
      Object.entries(data ?? {}).flatMap(([group, value]) =>
        value && typeof value === 'object' && !Array.isArray(value)
          ? Object.entries(value).map(([k, v]) => [`${group} › ${k}`, JSON.stringify(v)])
          : [[group, JSON.stringify(value)]],
      ),
    );
  const [old, now] = [flat(before), flat(after)];
  return [
    ...[...now.keys()].filter((k) => !old.has(k)).map((k) => `+ ${k}`),
    ...[...old.keys()].filter((k) => !now.has(k)).map((k) => `- ${k}`),
    ...[...now].filter(([k, v]) => old.has(k) && old.get(k) !== v).map(([k]) => `~ ${k}`),
  ];
}

/** Compares a result with the file kept in this repository, says what changed, and writes it. */
export function keep(title, path, data, { compact = false } = {}) {
  const file = join(root, path);
  const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const found = changes(before, data);
  console.log(`${title}: ${found.length ? `${found.length} changed` : 'up to date'}`);
  for (const line of found.slice(0, 40)) console.log(`  ${line}`);
  if (found.length > 40) console.log(`  … and ${found.length - 40} more`);
  if (checking && found.length) process.exitCode = 1;
  if (checking || (before && !found.length)) return;
  writeFileSync(file, `${JSON.stringify(data, null, compact ? 0 : 2)}\n`);
  console.log(`  written: ${relative(root, file)}`);
}
