/**
 * Writes `src/routes.json`: every route the panel expects of each service, from its pinned
 * contract and the routes not yet published (`UNPINNED`). The diagnostics asks each service for
 * them; `routes.test.ts` fails when the file is behind.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { routesOf } from '../src/routesOf';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const read = (service: string) => readFileSync(here(`../src/${service}/openapi.yaml`), 'utf8');

writeFileSync(here('../src/routes.json'), `${JSON.stringify(routesOf(read), null, 2)}\n`);
