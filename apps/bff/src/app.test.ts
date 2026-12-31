import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HealthResponseSchema } from '@dyingstar-admin/schemas';
import { buildApp } from './test/harness';

const spaDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'spa-'));
  writeFileSync(join(dir, 'index.html'), '<div id="root"></div>');
  return dir;
};

describe('BFF app', () => {
  it('answers the healthcheck', async () => {
    const res = await buildApp().app.request('/health');

    expect(res.status).toBe(200);
    expect(HealthResponseSchema.parse(await res.json()).status).toBe('ok');
  });

  it('describes the panel without any internal URL', async () => {
    const res = await buildApp().app.request('/api/panel');

    const body = await res.json();
    expect(body).toEqual({
      environment: 'testing',
      gameServerName: 'Universe Testing',
      services: [
        'persistence',
        'social',
        'social-management',
        'economie',
        'economie-wallets',
        'universesimulator',
        'npc',
        'law',
        'mission',
        'market',
        'inventory',
      ],
      // Public when set (the browser opens it, ADR 0027): unset here.
      npcStudioUrl: null,
    });
    expect(JSON.stringify(body)).not.toContain('http');
  });

  it('returns a JSON 404 for unknown API routes', async () => {
    const res = await buildApp().app.request('/api/nope');

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: 'NOT_FOUND' });
  });

  it('serves the SPA with an index.html fallback when a static dir is set', async () => {
    const res = await buildApp({ staticDir: spaDir() }).app.request('/explorer/some/deep/link');

    expect(res.status).toBe(200);
    expect(await res.text()).toContain('id="root"');
  });

  it('serves Nebula under its own address, beside the panel', async () => {
    const nebulaDir = spaDir();
    writeFileSync(join(nebulaDir, 'index.html'), 'nebula');
    writeFileSync(join(nebulaDir, 'app.js'), 'code');
    const { app } = buildApp({ staticDir: spaDir(), nebulaDir });
    const text = async (path: string) => (await app.request(path)).text();

    expect(await text('/nebula/')).toBe('nebula');
    expect(await text('/nebula/app.js')).toBe('code');
    expect(await text('/nebula/economy')).toBe('nebula');
    expect((await app.request('/nebula')).headers.get('location')).toBe('/nebula/');
    expect(await text('/explorer')).toContain('id="root"');
  });

  it('never answers unknown API routes with the SPA', async () => {
    const res = await buildApp({ staticDir: spaDir() }).app.request('/api/nope');

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: 'NOT_FOUND' });
  });

  it('does not serve the SPA in development', async () => {
    expect((await buildApp().app.request('/')).status).toBe(404);
  });
});
