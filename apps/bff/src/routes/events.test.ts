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
  run: null,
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

  it('tells who may offer a mission and what they have, and has their power fund them', async () => {
    const { request } = buildApp();
    const { issuers } = (await (await request('/api/events/missions/issuers')).json()) as {
      issuers: { id: string; nature: string }[];
    };
    expect(issuers[0]).toMatchObject({ id: sim.ares, nature: 'power' });
    const one = `/api/events/missions/issuers/${sim.communeM0002}`;
    const { funder } = (await (await request(one)).json()) as { funder: { id: string } };
    expect(funder.id).toBe(sim.ares);
    const sent = await request(`${one}/funds`, post({ amount: 300, requestId: PLAN }));
    expect([sent.status, ((await sent.json()) as { balance: number }).balance]).toEqual([201, 300]);
    const much = post({ amount: 100_001, requestId: PLAN });
    expect((await request(`${one}/funds`, much)).status).toBe(400);
  });

  it('offers a mission written by hand, and takes it back', async () => {
    const { request } = buildApp();
    const seen: unknown[] = [];
    mswServer.use(
      http.post('*/api/admin/written-missions', async ({ request: r }) => {
        seen.push(await r.json());
        return HttpResponse.json({}, { status: 201 });
      }),
      http.delete('*/api/admin/written-missions/:id', ({ params }) => {
        seen.push(params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const words = { en: 'The well', fr: 'Le puits' };
    const step = { kind: 'visit', villageId: sim.m0002 };
    const mission = {
      issuerId: sim.ares,
      steps: [step],
      title: words,
      text: words,
      players: 2,
      hours: 24,
    };
    expect((await request('/api/events/missions', post(mission))).status).toBe(201);
    expect((await request(`/api/events/missions/${PLAN}`, { method: 'DELETE' })).status).toBe(204);
    expect(seen).toEqual([mission, PLAN]);
    expect(await (await request('/api/events/missions')).json()).toEqual({ missions: [] });
    const short = post({ ...mission, title: { en: 'The well' } });
    expect((await request('/api/events/missions', short)).status).toBe(400);
  });

  it('keeps the scenarios, plays one in a village and stops it', async () => {
    const { request } = buildApp();
    const seen: unknown[] = [];
    const steps = [{ kind: 'comet', after: 60 }];
    const scenario = { id: PLAN, name: 'Night of the comet', steps };
    const saw = async (r: Request) =>
      seen.push([r.method, new URL(r.url).pathname, r.body && (await r.json())]);
    const gone = async ({ request: r }: { request: Request }) => {
      await saw(r);
      return new HttpResponse(null, { status: 204 });
    };
    mswServer.use(
      http.get('*/api/admin/scenarios', () => HttpResponse.json({ scenarios: [scenario] })),
      http.post('*/api/admin/scenarios', async ({ request: r }) => {
        await saw(r);
        return HttpResponse.json(scenario, { status: 201 });
      }),
      http.put('*/api/admin/scenarios/:id', async ({ request: r }) => {
        await saw(r);
        return HttpResponse.json(scenario);
      }),
      http.delete('*/api/admin/scenarios/:id', gone),
      http.post('*/api/admin/event-runs', async ({ request: r }) => {
        await saw(r);
        return HttpResponse.json([event], { status: 201 });
      }),
      http.delete('*/api/admin/event-runs/:id', gone),
    );
    const one = `/api/events/scenarios/${PLAN}`;
    const written = { name: scenario.name, steps };
    const run = { villageId: sim.m0002, name: scenario.name, events: [{ kind: 'comet' }] };
    expect(await (await request('/api/events/scenarios')).json()).toEqual({
      scenarios: [scenario],
    });
    expect((await request('/api/events/scenarios', post(written))).status).toBe(201);
    expect((await request(one, { ...post(written), method: 'PUT' })).status).toBe(200);
    expect((await request(one, { method: 'DELETE' })).status).toBe(204);
    expect((await request('/api/events/runs', post(run))).status).toBe(201);
    expect((await request(`/api/events/runs/${PLAN}`, { method: 'DELETE' })).status).toBe(204);
    expect(seen).toEqual([
      ['POST', '/api/admin/scenarios', written],
      ['PUT', `/api/admin/scenarios/${PLAN}`, written],
      ['DELETE', `/api/admin/scenarios/${PLAN}`, null],
      ['POST', '/api/admin/event-runs', run],
      ['DELETE', `/api/admin/event-runs/${PLAN}`, null],
    ]);
    // Nothing to play, or nothing in it.
    expect((await request('/api/events/runs', post({ ...run, events: [] }))).status).toBe(400);
    expect((await request('/api/events/scenarios', post({ name: 'x', steps: [] }))).status).toBe(
      400,
    );
  });

  it('has narrators plan events and read the economy, and neither change it nor see who did what', async () => {
    const as = async (role: string) => {
      const ctx = setup(fakeProvider(() => tokens({ realmRoles: [role], clientRoles: {} })));
      mswServer.use(
        http.post('*/api/admin/events', () => HttpResponse.json(event, { status: 201 })),
        http.delete('*/api/admin/scenarios/:id', () => new HttpResponse(null, { status: 204 })),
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
        await ask('GET', '/api/simulation/doings'),
        await ask('POST', '/api/simulation/simulation/pause'),
        await ask('GET', '/api/events/scenarios'),
        await ask('DELETE', `/api/events/scenarios/${PLAN}`),
      ];
    };
    expect(await as('narrator')).toEqual([200, 201, 200, 403, 403, 200, 204]);
    expect(await as('moderator')).toEqual([200, 403, 200, 200, 403, 200, 403]);
    expect(await as('admin')).toEqual([200, 201, 200, 200, 200, 200, 204]);
    expect(await as('player')).toEqual([403, 403, 403, 403, 403, 403, 403]);
  });
});

it('calls a wall of dust anywhere, for who may plan', async () => {
  const { request } = buildApp();
  let sent: unknown;
  mswServer.use(
    http.post('*/api/admin/dust-walls', async ({ request }) => {
      sent = await request.json();
      return new HttpResponse(null, { status: 201 });
    }),
  );
  const position = { x: 1, y: 2, z: 3 };
  expect((await request('/api/events/dust-walls', post({ position }))).status).toBe(201);
  expect(sent).toEqual({ position });
  expect((await request('/api/events/dust-walls', post({}))).status).toBe(400);
});

it('lists the machines, and breaks the chosen one for who may plan', async () => {
  const { request } = buildApp();
  const id = '00000000-0000-4000-8000-000000000001';
  const machine = { id, villageId: sim.m0002, kind: 'crusher', broken: false };
  let broken = '';
  mswServer.use(
    http.get('*/api/admin/machines', () => HttpResponse.json({ machines: [machine] })),
    http.post('*/api/admin/machines/:id/break', ({ params }) => {
      broken = String(params.id);
      return new HttpResponse(null, { status: 201 });
    }),
  );
  const list = await request(`/api/events/machines?village=${sim.m0002}`);
  expect(await list.json()).toEqual({ machines: [machine] });
  expect((await request(`/api/events/machines/${id}/break`, post({}))).status).toBe(201);
  expect(broken).toBe(id);
});

it('sends a player somewhere in the game, for who runs the simulation', async () => {
  const { request } = buildApp();
  const id = '00000000-0000-4000-8000-000000000002';
  let sent: unknown;
  mswServer.use(
    http.post('*/api/admin/players/:id/move', async ({ request, params }) => {
      sent = { id: params.id, ...((await request.json()) as object) };
      return new HttpResponse(null, { status: 202 });
    }),
  );
  const to = { planet: 'tarsis_3', x: 0, y: 1, z: 0 };
  expect((await request(`/api/events/players/${id}/move`, post(to))).status).toBe(202);
  expect(sent).toEqual({ id, ...to });
  expect((await request(`/api/events/players/${id}/move`, post({ x: 1 }))).status).toBe(400);
});
