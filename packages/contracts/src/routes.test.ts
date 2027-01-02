import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { expect, it } from 'vitest';
import routes from './routes.json';
import { routesOf } from './routesOf';

it('lists every route of every pinned contract (`pnpm routes` brings it up to date)', () => {
  const read = (service: string) =>
    readFileSync(fileURLToPath(new URL(`./${service}/openapi.yaml`, import.meta.url)), 'utf8');
  expect(routes).toEqual(routesOf(read));
});
