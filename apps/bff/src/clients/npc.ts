import { z } from 'zod';
import {
  zAddSpeechBlocklistEntryResponse,
  zBanNpcResponse,
  zBulkDeleteNpcsResponse,
  zCreateGatewayTokenResponse,
  zDeleteGatewayTokenResponse,
  zDeleteNpcResponse,
  zForgetRemoteMemoryResponse,
  zGetNpcEventsResponse,
  zGetNpcModerationResponse,
  zGetNpcResponse,
  zGetRemoteMemoriesResponse,
  zGetSettingsResponse,
  zGiveDialogueToManyResponse,
  zGiveRemoteDialogueResponse,
  zKickNpcResponse,
  zListEventsResponse,
  zListGatewayTokensResponse,
  zListModerationAuditResponse,
  zListNpcsResponse,
  zListRemoteNpcsResponse,
  zListSpeechBlocklistResponse,
  zMoveNpcResponse,
  zNpcNamesResponse,
  zPatchGatewayTokenResponse,
  zPatchNpcResponse,
  zPutSettingsResponse,
  zQuarantineNpcResponse,
  zQuietNpcResponse,
  zRemoveSpeechBlocklistEntryResponse,
  zResetNpcCredentialsResponse,
  zRotateGatewayTokenResponse,
  zStopNpcResponse,
  zTestSpeechBlocklistResponse,
  zUnbanNpcResponse,
  zUnquarantineNpcResponse,
  zUnquietNpcResponse,
  type PanelBulkDelete,
  type PanelDialogue,
  type PanelForget,
  type PanelGatewayTokenCreate,
  type PanelGatewayTokenPatch,
  type PanelMove,
  type PanelNpcPatch,
  type PanelQuiet,
  type PanelReason,
  type PanelSanction,
  type PanelSettings,
} from '@dyingstar-admin/contracts/npc';
import { createUpstream, type Query } from './upstream';

export interface NpcClientOptions {
  /** The `npc` service's base URL, without `/api` (e.g. `http://service-npc:9400`). */
  baseUrl: string;
  timeoutMs: number;
}

/** An events page: by kind, older than `before` (an event id, `int64`), at most `limit`. */
export interface EventsQuery {
  kind?: string | undefined;
  before?: bigint | undefined;
  limit?: number | undefined;
}

/** `int64` ids travel as text in a query string. */
const eventsQuery = ({ before, ...query }: EventsQuery): Query => ({
  ...query,
  before: before?.toString(),
});

/**
 * HTTP client for the `npc` service, the NPC gateway (contract pinned in
 * `@dyingstar-admin/contracts/npc`, ADR 0031 and 0033): who the NPCs are (Keycloak accounts,
 * names, planet, the token whose client declared them), the global switch, events, moderation
 * of an NPC in game wherever its client runs, and the gateway tokens. Always with the person's
 * token on its Admin API (`/api/admin/*`): the service checks the moderation role itself (reads
 * `moderator`+, writes `admin` or `supervisor`, a few interventions `moderator`). How the NPCs
 * live (routines, tasks, logs, their configuration) is managed in their client's studio.
 */
export function createNpcClient({ baseUrl, timeoutMs }: NpcClientOptions) {
  const { call, get } = createUpstream({ name: 'NPC gateway', baseUrl, timeoutMs });
  const admin = (path: string) => `/admin${path}`;
  const enc = (value: string) => encodeURIComponent(value);
  const npc = (id: string, rest = '') => admin(`/npcs/${enc(id)}${rest}`);
  type Token = string | undefined;
  const post = <T extends z.ZodType>(token: Token, path: string, schema: T, body?: unknown) =>
    call('POST', token, path, schema, body === undefined ? {} : { body });

  return {
    /** The global switch and the counts (total, enabled, running, connected). */
    settings: (token: Token) => get(token, admin('/settings'), zGetSettingsResponse),
    /** Lets every NPC play, or none. */
    saveSettings: (token: Token, body: PanelSettings) =>
      call('PUT', token, admin('/settings'), zPutSettingsResponse, { body }),
    /** The NPCs with their live status; `total` counts the matches before `online`. */
    npcs: (token: Token, query: Query) => get(token, admin('/npcs'), zListNpcsResponse, query),
    /** One NPC and its live status. */
    npc: (token: Token, id: string) => get(token, npc(id), zGetNpcResponse),
    /** Its names, planet or notes; `null` clears a nullable field. */
    patchNpc: (token: Token, id: string, body: PanelNpcPatch) =>
      call('PATCH', token, npc(id), zPatchNpcResponse, { body }),
    /** Deletes an NPC: out of game, its Keycloak user and its row. */
    deleteNpc: (token: Token, id: string) => call('DELETE', token, npc(id), zDeleteNpcResponse),
    /** Deletes several; `errors` lists the ones that failed. */
    bulkDelete: (token: Token, body: PanelBulkDelete) =>
      post(token, admin('/npcs/bulk-delete'), zBulkDeleteNpcsResponse, body),
    /** A new random Keycloak password. */
    resetCredentials: (token: Token, id: string) =>
      post(token, npc(id, '/reset-credentials'), zResetNpcCredentialsResponse),
    /** An NPC's key events, newest first. */
    npcEvents: (token: Token, id: string, query: EventsQuery) =>
      get(token, npc(id, '/events'), zGetNpcEventsResponse, eventsQuery(query)),
    /** Every NPC's key events and the service-wide ones, newest first. */
    events: (token: Token, query: EventsQuery) =>
      get(token, admin('/events'), zListEventsResponse, eventsQuery(query)),

    // Moderation of an NPC in game (NPC_GATEWAY.md): audited, applied by the gateway.
    /** Its silence, sanctions, client connection and the last interventions. */
    moderation: (token: Token, id: string) =>
      get(token, npc(id, '/moderation'), zGetNpcModerationResponse),
    quiet: (token: Token, id: string, body: PanelQuiet) =>
      post(token, npc(id, '/quiet'), zQuietNpcResponse, body),
    unquiet: (token: Token, id: string) =>
      call('DELETE', token, npc(id, '/quiet'), zUnquietNpcResponse),
    /** Sends it somewhere; 409 when it is not in game. */
    move: (token: Token, id: string, body: PanelMove) =>
      post(token, npc(id, '/move'), zMoveNpcResponse, body),
    stop: (token: Token, id: string, body: PanelReason) =>
      post(token, npc(id, '/stop'), zStopNpcResponse, body),
    kick: (token: Token, id: string, body: PanelSanction) =>
      post(token, npc(id, '/kick'), zKickNpcResponse, body),
    quarantine: (token: Token, id: string, body: PanelSanction) =>
      post(token, npc(id, '/quarantine'), zQuarantineNpcResponse, body),
    unquarantine: (token: Token, id: string) =>
      call('DELETE', token, npc(id, '/quarantine'), zUnquarantineNpcResponse),
    ban: (token: Token, id: string, body: PanelSanction) =>
      post(token, npc(id, '/ban'), zBanNpcResponse, body),
    unban: (token: Token, id: string) => call('DELETE', token, npc(id, '/ban'), zUnbanNpcResponse),
    /** Its memory, as its client says it (audited by the service). */
    remoteMemories: (token: Token, id: string, query: Query) =>
      get(token, npc(id, '/remote/memories'), zGetRemoteMemoriesResponse, query),
    forgetRemote: (token: Token, id: string, body: PanelForget) =>
      post(token, npc(id, '/remote/forget'), zForgetRemoteMemoryResponse, body),
    /** A game master's dialogue: a tree given, or one opened for a player. */
    dialogue: (token: Token, id: string, body: PanelDialogue) =>
      post(token, npc(id, '/remote/dialogue'), zGiveRemoteDialogueResponse, body),
    /** One dialogue to many connected NPCs (those listed, or all). */
    dialogueToMany: (token: Token, body: { yaml: string; npcs?: string[]; reason?: string }) =>
      post(token, admin('/remote-npcs/dialogue'), zGiveDialogueToManyResponse, body),
    /** NPCs connected through the gateway now, with their client's state. */
    remoteNpcs: (token: Token) => get(token, admin('/remote-npcs'), zListRemoteNpcsResponse),

    // What the NPCs may not say, and everything done to them.
    /** The names it was known by. */
    names: (token: Token, id: string) => get(token, npc(id, '/names'), zNpcNamesResponse),
    /** Every intervention on every NPC, newest first. */
    interventions: (
      token: Token,
      { npc: of, ...query }: EventsQuery & { npc?: string | undefined },
    ) =>
      get(token, admin('/moderation/audit'), zListModerationAuditResponse, {
        ...eventsQuery(query),
        npc: of,
      }),
    forbiddenWords: (token: Token) =>
      get(token, admin('/speech-blocklist'), zListSpeechBlocklistResponse),
    /** In force at once for every NPC (admin). */
    forbid: (token: Token, body: { phrase: string }) =>
      post(token, admin('/speech-blocklist'), zAddSpeechBlocklistEntryResponse, body),
    allow: (token: Token, id: string) =>
      call(
        'DELETE',
        token,
        admin(`/speech-blocklist/${enc(id)}`),
        zRemoveSpeechBlocklistEntryResponse,
      ),
    testSpeech: (token: Token, body: { text: string }) =>
      post(token, admin('/speech-blocklist/test'), zTestSpeechBlocklistResponse, body),

    // Gateway tokens: the NPC clients' keys.
    tokens: (token: Token) => get(token, admin('/gateway-tokens'), zListGatewayTokensResponse),
    /** A new token; its key is in the answer, this once. */
    createToken: (token: Token, body: PanelGatewayTokenCreate) =>
      post(token, admin('/gateway-tokens'), zCreateGatewayTokenResponse, body),
    patchToken: (token: Token, id: string, body: PanelGatewayTokenPatch) =>
      call('PATCH', token, admin(`/gateway-tokens/${enc(id)}`), zPatchGatewayTokenResponse, {
        body,
      }),
    /** A new key, this once; the old one stops. */
    rotateToken: (token: Token, id: string) =>
      post(token, admin(`/gateway-tokens/${enc(id)}/rotate`), zRotateGatewayTokenResponse),
    /** The token and the NPCs its client declared. */
    deleteToken: (token: Token, id: string) =>
      call('DELETE', token, admin(`/gateway-tokens/${enc(id)}`), zDeleteGatewayTokenResponse),
  };
}

export type NpcClient = ReturnType<typeof createNpcClient>;
