import { Hono, type Context } from 'hono';
import { z } from 'zod';
import {
  zGetNpcEventsQuery,
  zGetRemoteMemoriesQuery,
  zListEventsQuery,
  zListModerationAuditQuery,
  zPanelBulkDelete,
  zPanelDialogue,
  zPanelForget,
  zPanelGatewayTokenCreate,
  zPanelGatewayTokenPatch,
  zPanelListNpcsQuery,
  zPanelMove,
  zPanelNpcPatch,
  zPanelPhrase,
  zPanelQuiet,
  zPanelReason,
  zPanelSanction,
  zPanelSettings,
  zPanelSpeechTest,
} from '@dyingstar-admin/contracts/npc';
import { requirePermission, type SessionContext } from '../auth/auth';
import type { NpcClient } from '../clients/npc';
import { fromQuery, jsonSafe, validate } from '../lib/validate';

const NpcPath = z.object({ id: z.uuid() });
const TokenPath = z.object({ id: z.uuid() });
const WordPath = z.object({ id: z.string().regex(/^\d{1,19}$/) });
const DialogueToMany = z
  .object({
    yaml: z.string().trim().min(1).max(200_000),
    npcs: z.array(z.uuid()).max(2000).optional(),
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

/**
 * The NPCs section (ADR 0031, amended by ADR 0033): the `npc` service, the NPC gateway — who the
 * NPCs are, the global switch, events, moderation and the gateway tokens — always with the
 * person's token, which it checks itself. How the NPCs live is managed in their client's studio
 * (the cluster client's is linked from the SPA, `npcStudioUrl` of `GET /api/panel`): nothing here.
 *
 * `npc.see` opens who the NPCs are and what they do (checked where it is mounted), `npc.view` the rest, `npc.moderate` the interventions
 * on an NPC in game, `npc.manage` the writes. Inputs are validated with the pinned contract (and
 * its `code.ts`) before any call; `int64` ids go through `jsonSafe`.
 */
export function npcRoutes(npc: NpcClient) {
  const session = (c: Context) => (c.var as SessionContext['Variables']).session;
  const token = (c: Context) => session(c)?.tokens.accessToken;
  const staff = requirePermission('npc.view');
  const manage = requirePermission('npc.manage');
  const moderate = requirePermission('npc.moderate');
  const json = (c: Context, data: unknown, status: 200 | 201 = 200) =>
    c.json(jsonSafe(data), status);
  return (
    new Hono<SessionContext>()
      // ─── The gateway: who the NPCs are ───────────────────────────────────────
      .get('/settings', staff, async (c) => json(c, await npc.settings(token(c))))
      .get('/npcs', validate('query', fromQuery(zPanelListNpcsQuery)), async (c) =>
        json(c, await npc.npcs(token(c), c.req.valid('query'))),
      )
      .get('/npcs/:id', validate('param', NpcPath), async (c) =>
        json(c, await npc.npc(token(c), c.req.valid('param').id)),
      )
      .get(
        '/npcs/:id/events',
        staff,
        validate('param', NpcPath),
        validate('query', fromQuery(zGetNpcEventsQuery)),
        async (c) =>
          json(c, await npc.npcEvents(token(c), c.req.valid('param').id, c.req.valid('query'))),
      )
      .get('/events', staff, validate('query', fromQuery(zListEventsQuery)), async (c) =>
        json(c, await npc.events(token(c), c.req.valid('query'))),
      )
      .put('/settings', manage, validate('json', zPanelSettings), async (c) =>
        json(c, await npc.saveSettings(token(c), c.req.valid('json'))),
      )
      .patch(
        '/npcs/:id',
        manage,
        validate('param', NpcPath),
        validate('json', zPanelNpcPatch),
        async (c) =>
          json(c, await npc.patchNpc(token(c), c.req.valid('param').id, c.req.valid('json'))),
      )
      .delete('/npcs/:id', manage, validate('param', NpcPath), async (c) => {
        await npc.deleteNpc(token(c), c.req.valid('param').id);
        return c.body(null, 204);
      })
      .post('/npcs/bulk-delete', manage, validate('json', zPanelBulkDelete), async (c) =>
        json(c, await npc.bulkDelete(token(c), c.req.valid('json'))),
      )
      .post('/npcs/:id/reset-credentials', manage, validate('param', NpcPath), async (c) => {
        await npc.resetCredentials(token(c), c.req.valid('param').id);
        return c.body(null, 204);
      })

      // ─── The gateway: interventions on an NPC in game ────────────────────────
      .get('/npcs/:id/moderation', staff, validate('param', NpcPath), async (c) =>
        json(c, await npc.moderation(token(c), c.req.valid('param').id)),
      )
      .get('/remote-npcs', async (c) => json(c, await npc.remoteNpcs(token(c))))
      .post(
        '/npcs/:id/quiet',
        moderate,
        validate('param', NpcPath),
        validate('json', zPanelQuiet),
        async (c) =>
          json(c, await npc.quiet(token(c), c.req.valid('param').id, c.req.valid('json'))),
      )
      .delete('/npcs/:id/quiet', moderate, validate('param', NpcPath), async (c) =>
        json(c, await npc.unquiet(token(c), c.req.valid('param').id)),
      )
      .post(
        '/npcs/:id/move',
        moderate,
        validate('param', NpcPath),
        validate('json', zPanelMove),
        async (c) =>
          json(c, await npc.move(token(c), c.req.valid('param').id, c.req.valid('json'))),
      )
      .post(
        '/npcs/:id/stop',
        moderate,
        validate('param', NpcPath),
        validate('json', zPanelReason),
        async (c) =>
          json(c, await npc.stop(token(c), c.req.valid('param').id, c.req.valid('json'))),
      )
      .post(
        '/npcs/:id/kick',
        moderate,
        validate('param', NpcPath),
        validate('json', zPanelSanction),
        async (c) =>
          json(c, await npc.kick(token(c), c.req.valid('param').id, c.req.valid('json'))),
      )
      .post(
        '/npcs/:id/quarantine',
        moderate,
        validate('param', NpcPath),
        validate('json', zPanelSanction),
        async (c) =>
          json(c, await npc.quarantine(token(c), c.req.valid('param').id, c.req.valid('json'))),
      )
      .delete('/npcs/:id/quarantine', moderate, validate('param', NpcPath), async (c) =>
        json(c, await npc.unquarantine(token(c), c.req.valid('param').id)),
      )
      .post(
        '/npcs/:id/ban',
        moderate,
        validate('param', NpcPath),
        validate('json', zPanelSanction),
        async (c) => json(c, await npc.ban(token(c), c.req.valid('param').id, c.req.valid('json'))),
      )
      .delete('/npcs/:id/ban', moderate, validate('param', NpcPath), async (c) =>
        json(c, await npc.unban(token(c), c.req.valid('param').id)),
      )
      .get(
        '/npcs/:id/remote/memories',
        moderate,
        validate('param', NpcPath),
        validate('query', fromQuery(zGetRemoteMemoriesQuery)),
        async (c) =>
          json(
            c,
            await npc.remoteMemories(token(c), c.req.valid('param').id, c.req.valid('query')),
          ),
      )
      .post(
        '/npcs/:id/remote/forget',
        moderate,
        validate('param', NpcPath),
        validate('json', zPanelForget),
        async (c) =>
          json(c, await npc.forgetRemote(token(c), c.req.valid('param').id, c.req.valid('json'))),
      )
      .post(
        '/npcs/:id/remote/dialogue',
        moderate,
        validate('param', NpcPath),
        validate('json', zPanelDialogue),
        async (c) =>
          json(c, await npc.dialogue(token(c), c.req.valid('param').id, c.req.valid('json'))),
      )
      .post('/remote-npcs/dialogue', moderate, validate('json', DialogueToMany), async (c) =>
        json(c, await npc.dialogueToMany(token(c), c.req.valid('json'))),
      )

      // ─── The gateway: what they may not say, and everything done to them ─────
      .get('/npcs/:id/names', validate('param', NpcPath), async (c) =>
        json(c, await npc.names(token(c), c.req.valid('param').id)),
      )
      .get(
        '/interventions',
        staff,
        validate('query', fromQuery(zListModerationAuditQuery)),
        async (c) => json(c, await npc.interventions(token(c), c.req.valid('query'))),
      )
      .get('/speech-blocklist', staff, async (c) => json(c, await npc.forbiddenWords(token(c))))
      .post('/speech-blocklist', manage, validate('json', zPanelPhrase), async (c) =>
        json(c, await npc.forbid(token(c), c.req.valid('json')), 201),
      )
      .delete('/speech-blocklist/:id', manage, validate('param', WordPath), async (c) => {
        await npc.allow(token(c), c.req.valid('param').id);
        return c.body(null, 204);
      })
      .post('/speech-blocklist/test', staff, validate('json', zPanelSpeechTest), async (c) =>
        json(c, await npc.testSpeech(token(c), c.req.valid('json'))),
      )

      // ─── The gateway: the NPC clients' keys ──────────────────────────────────
      .get('/gateway-tokens', staff, async (c) => json(c, await npc.tokens(token(c))))
      .post('/gateway-tokens', manage, validate('json', zPanelGatewayTokenCreate), async (c) =>
        json(c, await npc.createToken(token(c), c.req.valid('json')), 201),
      )
      .patch(
        '/gateway-tokens/:id',
        manage,
        validate('param', TokenPath),
        validate('json', zPanelGatewayTokenPatch),
        async (c) =>
          json(c, await npc.patchToken(token(c), c.req.valid('param').id, c.req.valid('json'))),
      )
      .post('/gateway-tokens/:id/rotate', manage, validate('param', TokenPath), async (c) =>
        json(c, await npc.rotateToken(token(c), c.req.valid('param').id)),
      )
      .delete('/gateway-tokens/:id', manage, validate('param', TokenPath), async (c) => {
        await npc.deleteToken(token(c), c.req.valid('param').id);
        return c.body(null, 204);
      })
  );
}
