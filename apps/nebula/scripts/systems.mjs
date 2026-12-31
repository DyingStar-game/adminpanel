import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { game, read } from './game.mjs';

const SYSTEMS = 'scenes/systems';

/** The scene of each body of each system: its name (`tarsis_3`) and its text. */
export const bodyScenes = readdirSync(join(game, SYSTEMS), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap(({ name }) =>
    readdirSync(join(game, SYSTEMS, name))
      .filter((file) => file.endsWith('.tscn'))
      .map((file) => [file.replace('.tscn', ''), read(`${SYSTEMS}/${name}/${file}`)]),
  )
  .sort(([a], [b]) => a.localeCompare(b));
