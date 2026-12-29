import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { simulationIds as sim } from '@dyingstar-admin/testing';
import { fakeProvider, ORIGIN, setup, signIn, tokens } from '../test/auth';
import { buildApp, mswServer } from '../test/harness';

const PLAN = '0b1d0000-0000-0000-0000-0000000000e1';
const event = {
  id: PLAN,
  // A kind and a family the panel has never met are passed on as well.
  kind: 'comet',
  villageId: sim.m0002,
  from: 10,
  to: 20,
  villageHour: null,
  subject: null,
  planned: PLAN,
};
const kind = {
  id: 'comet',
  family: 'space',
  name: { en: 'Comet', fr: 'Comète' },
  foreseen: true,
  plan: null,
};
const post = (body: unknown, headers: Record<string, string> = {}) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

describe('events of the villages (ADR 0035)', () => {
  it('tells them, whatever their kind, no further than a month', async () => {
    const { request, universesimulator } = buildApp();
    universesimulator.data.events = { kinds: [kind], events: [event] };
    const res = await request('/api/events?days=14');
    expect(await res.json()).toEqual(universesimulator.data.events);
    expect((await request('/api/events?days=31')).status).toBe(400);
  });

  it('plans one and calls it off, passing on why the simulator refuses', async () => {
    const { request } = buildApp();
    const seen: unknown[] = [];
    let free = true;
    mswServer.use(
      http.post('*/api/admin/events', async ({ request: r }) => {
        seen.push(await r.json());
        return free
          ? HttpResponse.json(event, { status: 201 })
          : HttpResponse.json({ error: 'EVENT_TOO_CLOSE', message: 'too close' }, { status: 409 });
      }),
      http.delete('*/api/admin/events/:id', ({ params }) => {
        seen.push(params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const wanted = { villageId: sim.m0002, kind: 'comet', from: 10 };
    const res = await request('/api/events', post(wanted));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(event);
    expect((await request(`/api/events/${PLAN}`, { method: 'DELETE' })).status).toBe(204);
    expect(seen).toEqual([wanted, PLAN]);
    free = false;
    expect((await request('/api/events', post(wanted))).status).toBe(409);
    expect((await request('/api/events', post({ kind: 'comet' }))).status).toBe(400);
  });

  it('has narrators see and plan events, and nothing else of the simulator', async () => {
    const as = async (role: string) => {
      const ctx = setup(fakeProvider(() => tokens({ realmRoles: [role], clientRoles: {} })));
      mswServer.use(
        http.post('*/api/admin/events', () => HttpResponse.json(event, { status: 201 })),
      );
      const { cookie } = await signIn(ctx);
      const ask = async (method: string, path: string, body?: unknown) =>
        (
          await ctx.call(path, {
            method,
            cookie,
            headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
            ...(body ? { body: JSON.stringify(body) } : {}),
          })
        ).status;
      return [
        await ask('GET', '/api/events'),
        await ask('POST', '/api/events', { villageId: sim.m0002, kind: 'comet' }),
        await ask('GET', '/api/simulation/dashboard'),
      ];
    };
    expect(await as('narrator')).toEqual([200, 201, 403]);
    expect(await as('moderator')).toEqual([200, 403, 200]);
    expect(await as('admin')).toEqual([200, 201, 200]);
    expect(await as('player')).toEqual([403, 403, 403]);
  });
});
