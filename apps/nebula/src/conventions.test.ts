import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const src = join(import.meta.dirname);
const components = readdirSync(join(src, 'components'), { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
  .map((file) => join(src, 'components', file));

it('ADR 0014: every component has its tests next to it', () => {
  expect(components.filter((f) => !existsSync(f.replace(/\.tsx$/, '.test.tsx')))).toEqual([]);
});

it('ADR 0020: text sizes come from the scale', () => {
  const arbitrary = components.filter((f) => /\btext-\[[^\]]+\]/.test(readFileSync(f, 'utf8')));
  expect(arbitrary).toEqual([]);
});
