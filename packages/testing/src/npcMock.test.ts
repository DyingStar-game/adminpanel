import { setupServer } from 'msw/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  zBulkDeleteNpcsResponse,
  zCreateGatewayTokenResponse,
  zGetNpcEventsResponse,
  zGetNpcModerationResponse,
  zGetNpcResponse,
  zGetSettingsResponse,
  zKickNpcResponse,
  zListEventsResponse,
  zListGatewayTokensResponse,
  zListNpcsResponse,
  zListRemoteNpcsResponse,
  zMoveNpcResponse,
  zPatchGatewayTokenResponse,
  zPatchNpcResponse,
  zPutSettingsResponse,
  zQuietNpcResponse,
  zRotateGatewayTokenResponse,
} from '@dyingstar-admin/contracts/npc';
import { createNpcMock, npcIds as ids, NPC_URL } from './npcMock';

const mock = createNpcMock();
const server = setupServer(...mock.handlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

const url = (path: string) => `${NPC_URL}/api/admin${path}`;
const read = async (path: string) => (await fetch(url(path))).json();
const send = (method: string, path: string, body?: unknown) =>
  fetch(url(path), {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const valid = async (res: Response, schema: z.ZodType, label: string) => {
  expect(schema.safeParse(await res.json()).error, label).toBeUndefined();
};

describe('npc mock, the NPC gateway (ADR 0031, 0033)', () => {
  it('answers as the contracts say', async () => {
    const checks: [string, z.ZodType][] = [
      ['/settings', zGetSettingsResponse],
      ['/npcs', zListNpcsResponse],
      ['/npcs?online=true', zListNpcsResponse],
      ...[ids.alain, ids.berthe, ids.camille, ids.denis, ids.elise].map(
        (id): [string, z.ZodType] => [`/npcs/${id}`, zGetNpcResponse],
      ),
      [`/npcs/${ids.alain}/events`, zGetNpcEventsResponse],
      ['/events', zListEventsResponse],
      [`/npcs/${ids.camille}/moderation`, zGetNpcModerationResponse],
      [`/npcs/${ids.elise}/moderation`, zGetNpcModerationResponse],
      ['/remote-npcs', zListRemoteNpcsResponse],
      ['/gateway-tokens', zListGatewayTokensResponse],
    ];
    for (const [path, schema] of checks) {
      expect(schema.safeParse(await read(path)).error, path).toBeUndefined();
    }
  });

  it('answers writes as the contracts say', async () => {
    const own = createNpcMock();
    server.resetHandlers(...own.handlers);
    try {
      await valid(
        await send('PUT', '/settings', { npcsEnabled: true }),
        zPutSettingsResponse,
        'settings',
      );
      await valid(
        await send('PATCH', `/npcs/${ids.denis}`, {
          lastName: 'Faure-Martin',
          notes: 'test',
        }),
        zPatchNpcResponse,
        'patch',
      );
      await valid(
        await send('POST', `/npcs/${ids.alain}/quiet`, {
          durationS: 600,
          reason: 'spam',
        }),
        zQuietNpcResponse,
        'quiet',
      );
      await valid(
        await send('POST', `/npcs/${ids.alain}/move`, { kind: 'go_home' }),
        zMoveNpcResponse,
        'move',
      );
      await valid(
        await send('POST', `/npcs/${ids.alain}/kick`, { reason: 'stuck' }),
        zKickNpcResponse,
        'kick',
      );
      const created = await send('POST', '/gateway-tokens', {
        label: 'p2',
        maxNpcs: 2,
        services: { social: 'read' },
      });
      const { token } = (await created.clone().json()) as { token: { id: string } };
      await valid(created, zCreateGatewayTokenResponse, 'token');
      await valid(
        await send('PATCH', `/gateway-tokens/${token.id}`, { maxNpcs: 3 }),
        zPatchGatewayTokenResponse,
        'patch token',
      );
      await valid(
        await send('POST', `/gateway-tokens/${token.id}/rotate`),
        zRotateGatewayTokenResponse,
        'rotate',
      );
      await valid(
        await send('POST', '/npcs/bulk-delete', { ids: [ids.elise] }),
        zBulkDeleteNpcsResponse,
        'bulk delete',
      );
    } finally {
      server.resetHandlers(...mock.handlers);
    }
  });

  it('follows the rules of the gateway', async () => {
    const own = createNpcMock();
    server.resetHandlers(...own.handlers);
    try {
      // A sanction needs a reason; moving an NPC not in game is refused.
      expect((await send('POST', `/npcs/${ids.alain}/kick`, {})).status).toBe(400);
      expect((await send('POST', `/npcs/${ids.berthe}/move`, { kind: 'go_home' })).status).toBe(
        409,
      );
      // A token grants known services only, 1 to 500 NPCs.
      expect(
        (
          await send('POST', '/gateway-tokens', {
            label: 'x',
            services: { bank: 'read' },
          })
        ).status,
      ).toBe(400);
      expect((await send('POST', '/gateway-tokens', { label: 'x', maxNpcs: 501 })).status).toBe(
        400,
      );
      // Deleting a token deletes its NPCs.
      await send('DELETE', `/gateway-tokens/${ids.playerToken}`);
      expect(own.data.npcs.some((n) => n.id === ids.elise)).toBe(false);
    } finally {
      server.resetHandlers(...mock.handlers);
    }
  });
});
