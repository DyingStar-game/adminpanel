import { http, HttpResponse } from 'msw';
import type {
  Event,
  GatewayTokenListed,
  ModerationAudit,
  Mute,
  Npc,
  RemoteView,
} from '@dyingstar-admin/contracts/npc';
/** Base URL used by tests for the mocked `npc` service, the NPC gateway (ADR 0031). */
export const NPC_URL = 'http://npc.test';
/**
 * Ids of the fixtures: NPCs are Keycloak users (their id is the JWT `sub` and the Horizon player
 * id); depots are persistence `cargo_depot` UUIDs; tokens are the gateway's.
 */
export const npcIds = {
  /** Storekeeper 1 of M0012, in game, stocking shelves. */
  alain: 'c0ffee00-0000-4000-8000-000000000001',
  /** Storekeeper 2 of M0012, off its hours (not in game). */
  berthe: 'c0ffee00-0000-4000-8000-000000000002',
  /** Villager of M0012, in game, on a manual task (task 3), silenced by a moderator. */
  camille: 'c0ffee00-0000-4000-8000-000000000003',
  /** Not given a role yet, paused by the cluster client. */
  denis: 'c0ffee00-0000-4000-8000-000000000004',
  /** Another client's NPC (a player's), quarantined; Keycloak in error. */
  elise: 'c0ffee00-0000-4000-8000-000000000005',
  /** Cargo depot of M0012 (its storekeepers' workplace). */
  m0012Depot: '0cde0000-0000-4000-8000-000000000121',
  /** Another cargo depot, for a workplace set by hand. */
  m0013Depot: '0cde0000-0000-4000-8000-000000000131',
  /** The cluster client's gateway token (its key set at start). */
  clusterToken: '70ce0000-0000-4000-8000-000000000001',
  /** A player's token. */
  playerToken: '70ce0000-0000-4000-8000-000000000002',
} as const;

const SERVICES = ['social', 'economie', 'inventory', 'market', 'mission'];
const MODERATOR_MAX_MUTE_S = 3600;

export interface NpcDataset {
  /** The gateway's: who the NPCs are, the switch, events, moderation, tokens. */
  settings: { npcsEnabled: boolean; updatedAt: string; updatedBy: string | null };
  npcs: Npc[];
  events: Event[];
  moderation: Map<
    string,
    { mute: Mute | null; quarantined: boolean; banned: boolean; audit: ModerationAudit[] }
  >;
  /** What each connected NPC's client last said (`remote-npcs`). */
  remote: Map<string, RemoteView>;
  tokens: GatewayTokenListed[];
}

const MINUTE = 60_000;

/** One NPC of the gateway, with the defaults a new one gets. */
function npcRow(
  now: number,
  id: string,
  firstName: string,
  lastName: string,
  extra: Partial<Npc>,
): Npc {
  const at = (minutes: number) => new Date(now - minutes * MINUTE).toISOString();
  return {
    id,
    login: `npc-${id.replace(/-/g, '').slice(-8)}`,
    firstName,
    lastName,
    displayName: `${firstName} ${lastName}`,
    tokenId: npcIds.clusterToken,
    planet: null,
    kcState: 'ready',
    kcError: null,
    lastSeenAt: null,
    notes: null,
    createdBy: 'cluster client',
    createdAt: at(600),
    updatedAt: at(60),
    live: {
      running: false,
      connected: false,
      status: null,
      currentAction: null,
      runningSince: null,
    },
    ...extra,
  };
}

/**
 * NPCs of the mining village M0012 on SandBox (`tarsis_3`), the global switch on. The gateway
 * knows five NPCs: four the cluster client declared (two in game, one silenced by a moderator)
 * and a player's, quarantined, whose Keycloak account failed. Times are relative to `now`.
 */
export function createNpcDataset(now = Date.now()): NpcDataset {
  const at = (minutes: number) => new Date(now - minutes * MINUTE).toISOString();
  const nowS = Math.floor(now / 1000);
  const s = npcIds;
  const live = (
    status: string,
    action: string,
    source: 'client' | 'moderation',
    minutes: number,
  ) => ({
    running: true,
    connected: true,
    status,
    currentAction: { name: action, source, taskId: null, startedAt: at(minutes) },
    runningSince: at(120),
  });
  const npcs: Npc[] = [
    npcRow(now, s.alain, 'Alain', 'Deloin', {
      lastSeenAt: at(0),
      live: live('at_work', 'depot_store_item', 'client', 2),
    }),
    npcRow(now, s.berthe, 'Berthe', 'Morel', { lastSeenAt: at(90), createdAt: at(599) }),
    npcRow(now, s.camille, 'Camille', 'Roux', {
      lastSeenAt: at(0),
      createdAt: at(598),
      live: live('walking', 'manual:take_a_walk', 'client', 5),
    }),
    npcRow(now, s.denis, 'Denis', 'Faure', { createdAt: at(300) }),
    npcRow(now, s.elise, 'Élise', 'Garnier', {
      tokenId: s.playerToken,
      planet: 'tarsis_3',
      kcState: 'error',
      kcError: 'Keycloak error (409): User exists with same username',
      createdBy: 'player-kira',
      createdAt: at(200),
    }),
  ];
  let eventId = 0;
  const event = (
    npcId: string | null,
    kind: string,
    message: string,
    minutes: number,
    level: Event['level'] = 'info',
    data: Event['data'] = null,
  ): Event => ({ id: ++eventId, npcId, ts: at(minutes), kind, level, message, data });
  const events: Event[] = [
    event(s.alain, 'created', 'declared by its client', 600),
    event(s.berthe, 'created', 'declared by its client', 599),
    event(s.camille, 'created', 'declared by its client', 598),
    event(null, 'global_switch', 'NPCs enabled by dev-admin', 590, 'info', { npcsEnabled: true }),
    event(s.alain, 'connected', 'in game', 119),
    event(s.camille, 'mod_quiet', 'quiet by dev-moderator: done', 10, 'info', { reason: 'spam' }),
    event(s.elise, 'mod_quarantine', 'quarantine by dev-admin: done', 100, 'warn', {
      reason: 'abuse',
    }),
  ];
  const audit = (
    id: number,
    kind: string,
    minutes: number,
    data: Record<string, unknown>,
  ): ModerationAudit => ({
    id,
    ts: at(minutes),
    kind,
    moderatorId: 'a0000000-0000-4000-8000-000000000001',
    data,
  });
  const moderation: NpcDataset['moderation'] = new Map([
    [
      s.camille,
      {
        mute: { until_s: nowS + 45 * 60, by: 'dev-moderator', reason: 'spam' },
        quarantined: false,
        banned: false,
        audit: [
          audit(1, 'mod_quiet', 10, {
            moderator: 'dev-moderator',
            outcome: 'done',
            reason: 'spam',
          }),
        ],
      },
    ],
    [
      s.elise,
      {
        mute: null,
        quarantined: true,
        banned: false,
        audit: [
          audit(2, 'mod_quarantine', 100, {
            moderator: 'dev-admin',
            outcome: 'done',
            reason: 'abuse',
          }),
        ],
      },
    ],
  ]);
  const remote: NpcDataset['remote'] = new Map(
    [s.alain, s.camille].map((id) => [
      id,
      {
        version: '0.4.2',
        capabilities: ['say', 'go_to', 'vehicles'],
        connectedAt: nowS - 7200,
        lastSeen: nowS - 3,
        state: {
          action: id === s.alain ? 'depot_store_item' : 'manual:take_a_walk',
          status: 'at_work',
          muted: id === s.camille,
        },
        reports: [],
      },
    ]),
  );
  const all = Object.fromEntries(SERVICES.map((x) => [x, 'write' as const]));
  const tokens: GatewayTokenListed[] = [
    {
      id: s.clusterToken,
      label: 'cluster client',
      maxNpcs: 40,
      vehicles: true,
      provisioned: true,
      services: all,
      createdBy: null,
      createdAt: at(700),
      npcs: [s.alain, s.berthe, s.camille, s.denis],
      connected: 2,
    },
    {
      id: s.playerToken,
      label: 'player-kira',
      maxNpcs: 3,
      vehicles: false,
      provisioned: false,
      services: { social: 'read' },
      createdBy: 'dev-admin',
      createdAt: at(300),
      npcs: [s.elise],
      connected: 0,
    },
  ];
  return {
    settings: { npcsEnabled: true, updatedAt: at(590), updatedBy: 'dev-admin' },
    npcs,
    events,
    moderation,
    remote,
    tokens,
  };
}

export interface NpcMock {
  handlers: ReturnType<typeof http.get>[];
  data: NpcDataset;
  /** Authorization headers received, newest last. */
  tokens: (string | null)[];
  /** Writes received (method, path without `/api`, JSON body when there is one), oldest first. */
  writes: { call: string; body?: unknown }[];
}

/**
 * MSW handlers reproducing the NPC gateway's Admin API (`npc/src/admin/*.rs`, ADR 0031, 0033):
 * the NPCs with their live status (filters `token`, `online`, `q`; `total` before `online`),
 * names / planet / notes, deletion (one or several), the global switch, events newest first,
 * moderation (a moderator's silence needs a duration of at most 1 h, a sanction a reason, `move` /
 * `stop` refused when not in game, the audit newest first, a client's memory read only while
 * connected) and the gateway tokens (1 to 500 NPCs, known services only, the key shown once at
 * creation and rotation, deleting one deletes its NPCs). How the NPCs live is their client's
 * (the cluster client's studio): not here.
 *
 * Roles are not checked here (the gateway checks them).
 */
export function createNpcMock(
  data: NpcDataset = createNpcDataset(),
  baseUrl: string = NPC_URL,
): NpcMock {
  const tokens: (string | null)[] = [];
  const writes: { call: string; body?: unknown }[] = [];
  const admin = `${baseUrl}/api/admin`;
  let nextId = 100;
  let nextEvent = Math.max(0, ...data.events.map((e) => e.id)) + 1;
  let nextAudit = 100;
  let nextKey = 1;
  const seen = (request: Request) => tokens.push(request.headers.get('Authorization'));
  const wrote = (request: Request, body?: unknown) =>
    writes.push({
      call: `${request.method} ${new URL(request.url).pathname.replace(/^\/api(\/admin)?/, '')}`,
      ...(body === undefined ? {} : { body }),
    });
  /** A write's JSON body, recorded; null when it is not a JSON object. */
  const bodyOf = async (request: Request): Promise<Record<string, unknown> | null> => {
    const body: unknown = await request.json().catch(() => null);
    wrote(request, body);
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  };
  const failure = (status: number, error: string, message: string) =>
    HttpResponse.json({ error, message }, { status });
  const badRequest = (message: string) => failure(400, 'BAD_REQUEST', message);
  const notFound = (what: string) => failure(404, 'NOT_FOUND', `${what} not found`);
  const conflict = (message: string) => failure(409, 'CONFLICT', message);
  const noContent = () => new HttpResponse(null, { status: 204 });
  const nowIso = () => new Date().toISOString();
  const nowS = () => Math.floor(Date.now() / 1000);
  const isInt = (v: unknown, min: number, max: number) =>
    Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
  const log = (npcId: string | null, kind: string, message: string, extra: Event['data'] = null) =>
    data.events.push({
      id: nextEvent++,
      npcId,
      ts: nowIso(),
      kind,
      level: 'info',
      message,
      data: extra,
    });
  const find = (id: unknown) => data.npcs.find((n) => n.id === id);
  const counts = () => ({
    total: data.npcs.length,
    enabled: data.npcs.length,
    running: data.npcs.filter((n) => n.live.running).length,
    connected: data.npcs.filter((n) => n.live.connected).length,
  });
  const settings = () => HttpResponse.json({ settings: data.settings, counts: counts() });
  /** Events newest first, by NPC, kind and `before` (`db::events::list`). */
  const eventsOf = (url: URL, npcId: string | null) => {
    const kind = url.searchParams.get('kind');
    const before = url.searchParams.get('before');
    const limit = Number(url.searchParams.get('limit') ?? 100);
    if (before !== null && !/^\d+$/.test(before)) return badRequest('before: invalid integer');
    return HttpResponse.json({
      items: data.events
        .filter(
          (e) =>
            (npcId === null || e.npcId === npcId) &&
            (!kind || e.kind === kind) &&
            (before === null || e.id < Number(before)),
        )
        .sort((a, b) => b.id - a.id)
        .slice(0, Math.min(Math.max(limit, 1), 1000)),
    });
  };
  const deleteNpc = (id: string) => {
    data.npcs = data.npcs.filter((n) => n.id !== id);
    data.moderation.delete(id);
    data.remote.delete(id);
    for (const t of data.tokens) t.npcs = t.npcs.filter((n) => n !== id);
    log(null, 'npc_deleted', `NPC ${id} deleted`);
  };
  const moderationOf = (id: string) => {
    let m = data.moderation.get(id);
    if (!m) {
      m = { mute: null, quarantined: false, banned: false, audit: [] };
      data.moderation.set(id, m);
    }
    return m;
  };
  /** `make` and `record`: an intervention audited, or why it is refused. */
  const intervene = (id: string, kind: string, reason: unknown, sanction: boolean) => {
    const r = typeof reason === 'string' ? reason.trim() : '';
    if (r.length > 500) return 'reason longer than 500 characters';
    if (sanction && !r) return 'a sanction needs a reason';
    moderationOf(id).audit.unshift({
      id: nextAudit++,
      ts: nowIso(),
      kind,
      moderatorId: 'a0000000-0000-4000-8000-000000000001',
      data: { moderator: 'dev-admin', outcome: 'done', ...(r ? { reason: r } : {}) },
    });
    log(id, kind, `${kind.replace(/^mod_/, '')} by dev-admin: done`);
    return null;
  };
  const answer = (outcome = 'done') => HttpResponse.json({ orderId: `o-${nextAudit}`, outcome });
  const known = (id: unknown) => {
    const npc = find(id);
    return npc ?? null;
  };
  const setLive = (id: string, inGame: boolean) => {
    const npc = find(id);
    if (!npc) return;
    npc.live = inGame
      ? {
          running: true,
          connected: true,
          status: null,
          currentAction: null,
          runningSince: nowIso(),
        }
      : { running: false, connected: false, status: null, currentAction: null, runningSince: null };
  };
  /** A token as the gateway answers it (without its NPCs and connection count). */
  const tokenOf = (t: GatewayTokenListed) => ({
    id: t.id,
    label: t.label,
    maxNpcs: t.maxNpcs,
    vehicles: t.vehicles,
    provisioned: t.provisioned,
    services: t.services,
    createdBy: t.createdBy,
    createdAt: t.createdAt,
  });
  const newKey = () => `npcgw_mock${String(nextKey++).padStart(30, '0')}`;
  const grantsError = (services: unknown) => {
    if (services === undefined) return null;
    if (!services || typeof services !== 'object' || Array.isArray(services))
      return 'services: expected an object';
    const bad = Object.keys(services).find((k) => !SERVICES.includes(k));
    return bad ? `unknown service '${bad}' (one of: ${SERVICES.join(', ')})` : null;
  };

  const words = [{ id: 1, phrase: 'crapule', addedBy: 'dev-admin', addedAt: nowIso() }];
  const handlers = [
    // ─── Gateway: who the NPCs are ───────────────────────────────────────────
    http.get(`${admin}/settings`, ({ request }) => {
      seen(request);
      return settings();
    }),
    http.put(`${admin}/settings`, async ({ request }) => {
      seen(request);
      const body = await bodyOf(request);
      if (typeof body?.npcsEnabled !== 'boolean')
        return badRequest('npcsEnabled: expected a boolean');
      data.settings = {
        npcsEnabled: body.npcsEnabled,
        updatedAt: nowIso(),
        updatedBy: 'dev-admin',
      };
      if (!body.npcsEnabled) for (const n of data.npcs) setLive(n.id, false);
      log(null, 'global_switch', `NPCs ${body.npcsEnabled ? 'enabled' : 'disabled'} by dev-admin`);
      return settings();
    }),
    http.get(`${admin}/npcs`, ({ request }) => {
      seen(request);
      const q = new URL(request.url).searchParams;
      const text = q.get('q')?.toLowerCase();
      const token = q.get('token');
      const matches = [...data.npcs]
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .filter(
          (n) =>
            (!text || n.displayName.toLowerCase().includes(text) || n.login.includes(text)) &&
            (!token || n.tokenId === token),
        );
      const online = q.get('online');
      const listed =
        online === null ? matches : matches.filter((n) => n.live.connected === (online === 'true'));
      const offset = Number(q.get('offset') ?? 0);
      const limit = Number(q.get('limit') ?? 100);
      return HttpResponse.json({
        items: listed.slice(offset, offset + limit),
        total: matches.length,
      });
    }),
    http.post(`${admin}/npcs/bulk-delete`, async ({ request }) => {
      seen(request);
      const body = await bodyOf(request);
      if (!Array.isArray(body?.ids)) return badRequest('ids: expected a list');
      const deleted: string[] = [];
      const errors: string[] = [];
      for (const id of body.ids as string[]) {
        if (find(id)) {
          deleteNpc(id);
          deleted.push(id);
        } else errors.push(`NPC ${id} not found`);
      }
      return HttpResponse.json({ deleted, errors });
    }),
    http.get(`${admin}/npcs/:id`, ({ request, params }) => {
      seen(request);
      const npc = find(params.id);
      return npc ? HttpResponse.json({ npc }) : notFound(`NPC ${String(params.id)}`);
    }),
    http.patch(`${admin}/npcs/:id`, async ({ request, params }) => {
      seen(request);
      const body = await bodyOf(request);
      const npc = find(params.id);
      if (!npc) return notFound(`NPC ${String(params.id)}`);
      if (!body) return badRequest('body: expected an object');
      const unknown = Object.keys(body).find(
        (k) => !['firstName', 'lastName', 'planet', 'notes'].includes(k),
      );
      if (unknown) return badRequest(`unknown field \`${unknown}\``);
      for (const field of ['firstName', 'lastName'] as const) {
        if (body[field] === undefined) continue;
        const v = typeof body[field] === 'string' ? body[field].trim() : '';
        if (!v || v.length > 64) return badRequest(`${field} must be 1 to 64 characters`);
        npc[field] = v;
      }
      npc.displayName = `${npc.firstName} ${npc.lastName}`;
      if (body.planet !== undefined)
        npc.planet = typeof body.planet === 'string' ? body.planet : null;
      if (body.notes !== undefined) npc.notes = typeof body.notes === 'string' ? body.notes : null;
      npc.updatedAt = nowIso();
      return HttpResponse.json({ npc });
    }),
    http.delete(`${admin}/npcs/:id`, ({ request, params }) => {
      seen(request);
      wrote(request);
      if (!find(params.id)) return notFound(`NPC ${String(params.id)}`);
      deleteNpc(String(params.id));
      return noContent();
    }),
    http.post(`${admin}/npcs/:id/reset-credentials`, ({ request, params }) => {
      seen(request);
      wrote(request);
      return find(params.id) ? noContent() : notFound(`NPC ${String(params.id)}`);
    }),
    http.get(`${admin}/npcs/:id/events`, ({ request, params }) => {
      seen(request);
      return eventsOf(new URL(request.url), String(params.id));
    }),
    http.get(`${admin}/events`, ({ request }) => {
      seen(request);
      return eventsOf(new URL(request.url), null);
    }),

    // ─── Gateway: forbidden words, every intervention ────────────────────────
    http.get(`${admin}/npcs/:id/names`, ({ request, params }) => {
      seen(request);
      return HttpResponse.json({
        items:
          params.id === npcIds.camille
            ? [
                {
                  oldName: 'Camille Dubois',
                  newName: 'Camille Renard',
                  byWhom: 'dev-admin',
                  byClient: false,
                  at: '2026-12-01T10:00:00Z',
                },
              ]
            : [],
      });
    }),
    http.get(`${admin}/moderation/audit`, ({ request }) => {
      seen(request);
      const items = [npcIds.camille, npcIds.elise]
        .flatMap((id) => moderationOf(id).audit.map((a) => ({ ...a, npcId: id })))
        .sort((a, b) => b.ts.localeCompare(a.ts));
      return HttpResponse.json({ items, next: items.at(-1)?.id ?? null });
    }),
    http.get(`${admin}/speech-blocklist`, ({ request }) => {
      seen(request);
      return HttpResponse.json({ items: words });
    }),
    http.post(`${admin}/speech-blocklist`, async ({ request }) => {
      seen(request);
      const phrase = String((await bodyOf(request))?.phrase ?? '').toLowerCase();
      if (words.some((w) => w.phrase === phrase)) return conflict(`'${phrase}' is already listed`);
      const entry = { id: words.length + 1, phrase, addedBy: 'dev-admin', addedAt: nowIso() };
      words.push(entry);
      return HttpResponse.json({ entry }, { status: 201 });
    }),
    http.delete(`${admin}/speech-blocklist/:id`, ({ request, params }) => {
      seen(request);
      wrote(request);
      const at = words.findIndex((w) => String(w.id) === params.id);
      if (at < 0) return notFound(`entry ${String(params.id)}`);
      words.splice(at, 1);
      return noContent();
    }),
    http.post(`${admin}/speech-blocklist/test`, async ({ request }) => {
      seen(request);
      const text = String((await bodyOf(request))?.text ?? '').toLowerCase();
      return HttpResponse.json({ blocked: words.some((w) => text.includes(w.phrase)) });
    }),

    // ─── Gateway: moderation ─────────────────────────────────────────────────
    http.get(`${admin}/npcs/:id/moderation`, ({ request, params }) => {
      seen(request);
      const id = String(params.id);
      if (!known(id)) return notFound(`NPC ${id}`);
      const m = moderationOf(id);
      const mute = m.mute && (m.mute.until_s ?? Infinity) > nowS() ? m.mute : null;
      return HttpResponse.json({
        mute,
        quarantined: m.quarantined,
        banned: m.banned,
        remote: data.remote.get(id) ?? null,
        audit: m.audit.slice(0, 50),
      });
    }),
    http.get(`${admin}/remote-npcs`, ({ request }) => {
      seen(request);
      return HttpResponse.json({ items: [...data.remote].map(([id, client]) => ({ id, client })) });
    }),
    http.post(`${admin}/npcs/:id/quiet`, async ({ request, params }) => {
      seen(request);
      const id = String(params.id);
      const body = (await bodyOf(request)) ?? {};
      if (!known(id)) return notFound(`NPC ${id}`);
      const d = body.durationS;
      if (d !== undefined && !isInt(d, 1, MODERATOR_MAX_MUTE_S * 24))
        return badRequest('durationS: invalid');
      const error = intervene(id, 'mod_quiet', body.reason, false);
      if (error) return badRequest(error);
      moderationOf(id).mute = {
        until_s: typeof d === 'number' ? nowS() + d : null,
        by: 'dev-admin',
        reason: typeof body.reason === 'string' ? body.reason : null,
      };
      return answer();
    }),
    http.delete(`${admin}/npcs/:id/quiet`, ({ request, params }) => {
      seen(request);
      wrote(request);
      const id = String(params.id);
      if (!known(id)) return notFound(`NPC ${id}`);
      intervene(id, 'mod_unquiet', undefined, false);
      moderationOf(id).mute = null;
      return answer();
    }),
    ...(['move', 'stop'] as const).map((kind) =>
      http.post(`${admin}/npcs/:id/${kind}`, async ({ request, params }) => {
        seen(request);
        const id = String(params.id);
        const body = (await bodyOf(request)) ?? {};
        const npc = known(id);
        if (!npc) return notFound(`NPC ${id}`);
        if (
          kind === 'move' &&
          !['go_to_place', 'go_to_position', 'go_home'].includes(String(body.kind))
        ) {
          return badRequest('kind must be go_to_place, go_to_position or go_home');
        }
        if (!npc.live.connected) return conflict('this NPC is not in game');
        const error = intervene(id, kind === 'move' ? 'mod_move' : 'mod_stop', body.reason, false);
        if (error) return badRequest(error);
        return answer(kind === 'move' ? 'accepted' : 'done');
      }),
    ),
    ...(['kick', 'quarantine', 'ban'] as const).map((kind) =>
      http.post(`${admin}/npcs/:id/${kind}`, async ({ request, params }) => {
        seen(request);
        const id = String(params.id);
        const body = (await bodyOf(request)) ?? {};
        if (!known(id)) return notFound(`NPC ${id}`);
        const error = intervene(
          id,
          `mod_${kind === 'ban' ? 'ban_worker' : kind}`,
          body.reason,
          true,
        );
        if (error) return badRequest(error);
        if (kind === 'quarantine') moderationOf(id).quarantined = true;
        if (kind === 'ban') moderationOf(id).banned = true;
        setLive(id, false);
        data.remote.delete(id);
        return answer();
      }),
    ),
    ...(['quarantine', 'ban'] as const).map((kind) =>
      http.delete(`${admin}/npcs/:id/${kind}`, ({ request, params }) => {
        seen(request);
        wrote(request);
        const id = String(params.id);
        if (kind === 'quarantine') moderationOf(id).quarantined = false;
        else moderationOf(id).banned = false;
        intervene(id, kind === 'ban' ? 'mod_unban_worker' : 'mod_unquarantine', undefined, false);
        return HttpResponse.json({ outcome: 'done' });
      }),
    ),
    http.get(`${admin}/npcs/:id/remote/memories`, ({ request, params }) => {
      seen(request);
      const id = String(params.id);
      if (!data.remote.has(id)) return notFound(`remote NPC ${id}`);
      intervene(id, 'mod_memory_read', undefined, false);
      return HttpResponse.json({
        items: [
          {
            id: '7',
            at: nowIso(),
            subject: null,
            subjectName: 'Kira',
            note: 'Kira asked about the canteen',
            importance: 2,
          },
        ],
        nextPage: null,
      });
    }),
    http.post(`${admin}/npcs/:id/remote/forget`, async ({ request, params }) => {
      seen(request);
      const id = String(params.id);
      const body = (await bodyOf(request)) ?? {};
      if (!data.remote.has(id)) return notFound(`remote NPC ${id}`);
      intervene(id, 'mod_forget', body.reason, false);
      return answer();
    }),
    http.post(`${admin}/npcs/:id/remote/dialogue`, async ({ request, params }) => {
      seen(request);
      const id = String(params.id);
      const body = (await bodyOf(request)) ?? {};
      if (!data.remote.has(id)) return notFound(`remote NPC ${id}`);
      if (body.yaml === undefined && body.open === undefined)
        return badRequest('`yaml`, `open`, or both');
      if ((body.open === undefined) !== (body.player === undefined))
        return badRequest('`open` goes with `player`');
      if (typeof body.yaml === 'string' && !/^\s*id:/m.test(body.yaml))
        return badRequest('dialogue: missing field `id`');
      intervene(id, 'mod_dialogue', body.reason, false);
      return answer();
    }),
    http.post(`${admin}/remote-npcs/dialogue`, async ({ request }) => {
      seen(request);
      const body = (await bodyOf(request)) ?? {};
      if (typeof body.yaml !== 'string' || !/^\s*id:/m.test(body.yaml))
        return badRequest('dialogue: missing field `id`');
      const targets =
        Array.isArray(body.npcs) && body.npcs.length
          ? (body.npcs as string[])
          : [...data.remote.keys()];
      const sent = targets
        .filter((id) => data.remote.has(id))
        .map((npc) => ({ npc, orderId: `o-${nextAudit++}`, outcome: 'done' }));
      return HttpResponse.json({ sent, absent: targets.filter((id) => !data.remote.has(id)) });
    }),

    // ─── Gateway: tokens ─────────────────────────────────────────────────────
    http.get(`${admin}/gateway-tokens`, ({ request }) => {
      seen(request);
      return HttpResponse.json({ items: data.tokens });
    }),
    http.post(`${admin}/gateway-tokens`, async ({ request }) => {
      seen(request);
      const body = (await bodyOf(request)) ?? {};
      if (typeof body.label !== 'string' || !body.label.trim())
        return badRequest('label is required');
      const max = body.maxNpcs ?? 1;
      if (!isInt(max, 1, 500)) return badRequest('maxNpcs: 1 to 500');
      const error = grantsError(body.services);
      if (error) return badRequest(error);
      const listed: GatewayTokenListed = {
        id: `70ce0000-0000-4000-8000-${String(nextId++).padStart(12, '0')}`,
        label: body.label.trim(),
        maxNpcs: max as number,
        vehicles: body.vehicles === true,
        provisioned: false,
        services: (body.services ?? {}) as GatewayTokenListed['services'],
        createdBy: 'dev-admin',
        createdAt: nowIso(),
        npcs: [] as string[],
        connected: 0,
      };
      data.tokens.push(listed);
      return HttpResponse.json({ token: tokenOf(listed), key: newKey() }, { status: 201 });
    }),
    http.patch(`${admin}/gateway-tokens/:id`, async ({ request, params }) => {
      seen(request);
      const body = (await bodyOf(request)) ?? {};
      const t = data.tokens.find((x) => x.id === params.id);
      if (!t) return notFound(`gateway token ${String(params.id)}`);
      if (body.maxNpcs !== undefined && !isInt(body.maxNpcs, 1, 500))
        return badRequest('maxNpcs: 1 to 500');
      const error = grantsError(body.services);
      if (error) return badRequest(error);
      if (typeof body.maxNpcs === 'number') t.maxNpcs = body.maxNpcs;
      if (typeof body.vehicles === 'boolean') t.vehicles = body.vehicles;
      if (body.services) t.services = body.services as GatewayTokenListed['services'];
      return HttpResponse.json({ token: tokenOf(t) });
    }),
    http.post(`${admin}/gateway-tokens/:id/rotate`, ({ request, params }) => {
      seen(request);
      wrote(request);
      return data.tokens.some((x) => x.id === params.id)
        ? HttpResponse.json({ key: newKey() })
        : notFound(`gateway token ${String(params.id)}`);
    }),
    http.delete(`${admin}/gateway-tokens/:id`, ({ request, params }) => {
      seen(request);
      wrote(request);
      const t = data.tokens.find((x) => x.id === params.id);
      if (!t) return notFound(`gateway token ${String(params.id)}`);
      for (const id of t.npcs) deleteNpc(id);
      data.tokens = data.tokens.filter((x) => x.id !== t.id);
      return noContent();
    }),
  ];

  return { handlers, data, tokens, writes };
}
