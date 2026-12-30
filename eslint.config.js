import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import boundaries from 'eslint-plugin-boundaries';
import prettier from 'eslint-config-prettier';

/**
 * Atomic design levels of the web app (ADR 0014), lowest first.
 * A level may only import from lower levels; `ui` holds the shadcn/ui primitives.
 */
const LEVELS = ['ui', 'atoms', 'molecules', 'organisms', 'templates', 'pages', 'routes'];
const higherThan = (level) => LEVELS.slice(LEVELS.indexOf(level) + 1);
/** Levels that must stay pure: no data fetching, no API client. */
const PURE_LEVELS = ['ui', 'atoms', 'molecules'];

export default tseslint.config(
  {
    ignores: [
      '**/dist',
      '**/coverage',
      'apps/web/src/routeTree.gen.ts',
      'docs/design',
      // Generated from the services' OpenAPI (ADR 0024).
      'packages/contracts/src/*/generated',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    // Node: the BFF, the packages, config files and the scripts run in minikube's pods.
    files: [
      'apps/bff/**/*.ts',
      'packages/**/*.ts',
      '*.{js,ts}',
      'apps/*/*.{js,ts}',
      'docker/**/*.mjs',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh, boundaries },
    settings: {
      'boundaries/elements': [
        ...['ui', 'atoms', 'molecules', 'organisms', 'templates'].map((type) => ({
          type,
          pattern: `apps/web/src/components/${type}`,
        })),
        { type: 'pages', pattern: 'apps/web/src/pages' },
        { type: 'routes', pattern: 'apps/web/src/routes' },
      ],
      'boundaries/files': [{ category: 'api', pattern: '**/src/lib/api.ts' }],
      'import/resolver': { typescript: { project: 'apps/web/tsconfig.json' } },
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'cn',
              message: "shadcn's `cn` package: use `@/lib/cn` (clsx + tailwind-merge, ADR 0010).",
            },
            { name: 'next-themes', message: 'The theme lives in the preferences store.' },
          ],
        },
      ],
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'boundaries/dependencies': [
        'error',
        {
          default: 'allow',
          policies: [
            ...LEVELS.slice(0, -1).map((level) => ({
              from: { element: { type: level } },
              disallow: { to: { element: { types: { anyOf: higherThan(level) } } } },
            })),
            ...PURE_LEVELS.map((level) => ({
              from: { element: { type: level } },
              disallow: { to: { file: { categories: 'api' } } },
            })),
          ],
        },
      ],
    },
  },
  {
    // Pure levels: props in, events out. Data fetching starts at organisms (ADR 0014).
    files: PURE_LEVELS.map((level) => `apps/web/src/components/${level}/**/*.{ts,tsx}`),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'cn', message: 'Use `@/lib/cn` (clsx + tailwind-merge, ADR 0010).' },
            { name: 'next-themes', message: 'The theme lives in the preferences store.' },
            {
              name: '@tanstack/react-query',
              message: 'Atoms and molecules must stay pure: fetch data in organisms or pages.',
            },
          ],
        },
      ],
    },
  },
  {
    // Missing without HTTPS, as on the dev cluster: a page using them breaks there.
    files: ['apps/{web,nebula}/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', 'apps/web/src/lib/browser.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'crypto', property: 'randomUUID', message: 'Use `newUuid` (`@/lib/browser`).' },
        {
          object: 'navigator',
          property: 'clipboard',
          message: 'Use `copyText` (`@/lib/browser`).',
        },
      ],
    },
  },
  {
    // Sizes come from the Tailwind scale and the theme (`text-2xs`, `w-60`…), not arbitrary
    // pixels, so the UI stays consistent. Composite values (`clamp(…px…)`) stay possible.
    // Generated shadcn/ui primitives are left as they are.
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: ['apps/web/src/components/ui/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/\\[\\d+(\\.\\d+)?px\\]/]',
          message: 'Use a Tailwind scale or theme size instead of an arbitrary pixel value.',
        },
        {
          selector: 'TemplateElement[value.raw=/\\[\\d+(\\.\\d+)?px\\]/]',
          message: 'Use a Tailwind scale or theme size instead of an arbitrary pixel value.',
        },
      ],
    },
  },
  {
    // shadcn/ui primitives export their variants next to the component.
    files: ['apps/web/src/routes/**/*.tsx', 'apps/web/src/components/ui/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // Nebula (ADR 0035): its own components, over the panel's (`@`), never the other way round.
    files: ['apps/nebula/src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['~/*', '**/nebula/**'], message: 'The panel knows nothing of Nebula.' },
          ],
        },
      ],
    },
  },
  prettier,
);
