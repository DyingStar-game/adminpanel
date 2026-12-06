import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  zBanNpcResponse,
  zBulkDeleteNpcsResponse,
  zCreateGatewayTokenResponse,
  zForgetRemoteMemoryResponse,
  zGiveRemoteDialogueResponse,
  zKickNpcResponse,
  zMoveNpcResponse,
  zPatchGatewayTokenResponse,
  zPatchNpcResponse,
  zPutSettingsResponse,
  zQuarantineNpcResponse,
  zQuietNpcResponse,
  zRotateGatewayTokenResponse,
  zStopNpcResponse,
  zUnbanNpcResponse,
  zUnquarantineNpcResponse,
  zUnquietNpcResponse,
  type PanelDialogue,
  type PanelForget,
  type PanelGatewayTokenCreate,
  type PanelGatewayTokenPatch,
  type PanelMove,
  type PanelNpcPatch,
  type PanelQuiet,
  type PanelReason,
  type PanelSanction,
} from '@dyingstar-admin/contracts/npc';
import { apiSend } from '@/lib/api';

/**
 * Writes of the NPCs section (ADR 0031, 0033): the gateway's — switch, names, deletion,
 * moderation, tokens — through `/api/npc`. How the NPCs live is changed in their client's
 * studio. Every NPC view is refreshed after a write.
 */
function useAfterAction() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['npc'] });
}

const PATH = '/api/npc';
const enc = encodeURIComponent;

/** A mutation that refreshes the NPC views once done. */
function useNpcMutation<A, R>(fn: (args: A) => Promise<R>) {
  const afterAction = useAfterAction();
  return useMutation({ mutationFn: fn, onSuccess: afterAction });
}

/** Lets every NPC play, or none (the gateway's switch). */
export const useNpcSwitch = () =>
  useNpcMutation((npcsEnabled: boolean) =>
    apiSend('PUT', `${PATH}/settings`, { body: { npcsEnabled }, schema: zPutSettingsResponse }),
  );

/** Deletes several NPCs (the gateway: out of game, their Keycloak user, their row). */
export const useBulkDeleteNpcs = () =>
  useNpcMutation((ids: string[]) =>
    apiSend('POST', `${PATH}/npcs/bulk-delete`, { body: { ids }, schema: zBulkDeleteNpcsResponse }),
  );

/** Sets a new random Keycloak password. */
export const useResetNpcCredentials = () =>
  useNpcMutation((id: string) => apiSend('POST', `${PATH}/npcs/${enc(id)}/reset-credentials`));

/** Deletes an NPC: out of game, its Keycloak user, its row. */
export function useDeleteNpc() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiSend('DELETE', `${PATH}/npcs/${enc(id)}`),
    // Its own page is left: refresh the lists, never read the deleted NPC again.
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: ['npc', 'npc', id] });
      return queryClient.invalidateQueries({ queryKey: ['npc'] });
    },
  });
}

/** Its names, planet or notes (the gateway's). */
export const usePatchNpc = () =>
  useNpcMutation(({ id, patch }: { id: string; patch: PanelNpcPatch }) =>
    apiSend('PATCH', `${PATH}/npcs/${enc(id)}`, { body: patch, schema: zPatchNpcResponse }),
  );

// ─── Moderation (the gateway, `npc.moderate`) ────────────────────────────────

/** One intervention on an NPC in game, by its kind and body. */
export type Intervention =
  | { kind: 'quiet'; body: PanelQuiet }
  | { kind: 'unquiet' }
  | { kind: 'move'; body: PanelMove }
  | { kind: 'stop'; body: PanelReason }
  | { kind: 'kick' | 'quarantine' | 'ban'; body: PanelSanction }
  | { kind: 'unquarantine' | 'unban' }
  | { kind: 'forget'; body: PanelForget }
  | { kind: 'dialogue'; body: PanelDialogue };

/** Silence, move, stop, sanctions and their lifting, memory forgotten, a dialogue given. */
export const useModerateNpc = () =>
  useNpcMutation(({ id, action }: { id: string; action: Intervention }) => {
    const at = (rest: string) => `${PATH}/npcs/${enc(id)}${rest}`;
    switch (action.kind) {
      case 'quiet':
        return apiSend('POST', at('/quiet'), { body: action.body, schema: zQuietNpcResponse });
      case 'unquiet':
        return apiSend('DELETE', at('/quiet'), { schema: zUnquietNpcResponse });
      case 'move':
        return apiSend('POST', at('/move'), { body: action.body, schema: zMoveNpcResponse });
      case 'stop':
        return apiSend('POST', at('/stop'), { body: action.body, schema: zStopNpcResponse });
      case 'kick':
        return apiSend('POST', at('/kick'), { body: action.body, schema: zKickNpcResponse });
      case 'quarantine':
        return apiSend('POST', at('/quarantine'), {
          body: action.body,
          schema: zQuarantineNpcResponse,
        });
      case 'ban':
        return apiSend('POST', at('/ban'), { body: action.body, schema: zBanNpcResponse });
      case 'unquarantine':
        return apiSend('DELETE', at('/quarantine'), { schema: zUnquarantineNpcResponse });
      case 'unban':
        return apiSend('DELETE', at('/ban'), { schema: zUnbanNpcResponse });
      case 'forget':
        return apiSend('POST', at('/remote/forget'), {
          body: action.body,
          schema: zForgetRemoteMemoryResponse,
        });
      case 'dialogue':
        return apiSend('POST', at('/remote/dialogue'), {
          body: action.body,
          schema: zGiveRemoteDialogueResponse,
        });
    }
  });

// ─── Gateway tokens (`npc.manage`) ───────────────────────────────────────────

/** A new token; its key is in the answer, this once. */
export const useCreateGatewayToken = () =>
  useNpcMutation((body: PanelGatewayTokenCreate) =>
    apiSend('POST', `${PATH}/gateway-tokens`, { body, schema: zCreateGatewayTokenResponse }),
  );

/** Its limit, vehicles or services (its NPCs' channels close when a grant changes). */
export const usePatchGatewayToken = () =>
  useNpcMutation(({ id, patch }: { id: string; patch: PanelGatewayTokenPatch }) =>
    apiSend('PATCH', `${PATH}/gateway-tokens/${enc(id)}`, {
      body: patch,
      schema: zPatchGatewayTokenResponse,
    }),
  );

/** A new key, this once; the old one stops at once. */
export const useRotateGatewayToken = () =>
  useNpcMutation((id: string) =>
    apiSend('POST', `${PATH}/gateway-tokens/${enc(id)}/rotate`, {
      schema: zRotateGatewayTokenResponse,
    }),
  );

/** The token and the NPCs its client declared. */
export const useDeleteGatewayToken = () =>
  useNpcMutation((id: string) => apiSend('DELETE', `${PATH}/gateway-tokens/${enc(id)}`));
