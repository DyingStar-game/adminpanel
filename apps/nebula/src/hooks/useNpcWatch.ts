import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  zListModerationAuditResponse,
  zListSpeechBlocklistResponse,
  zNpcNamesResponse,
  zTestSpeechBlocklistResponse,
} from '@dyingstar-admin/contracts/npc';
import { apiGet, apiSend } from '@/lib/api';

const WORDS = '/api/npc/speech-blocklist';

/** The words and phrases no NPC may say. */
export const useForbiddenWords = () =>
  useQuery({
    queryKey: ['npc', 'words'],
    queryFn: () => apiGet(WORDS, zListSpeechBlocklistResponse),
  });

/** Forbids a phrase, or allows an entry again: in force at once for every NPC. */
export function useSetWord() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: { forbid: string } | { allow: string }) =>
      'forbid' in change
        ? apiSend('POST', WORDS, { body: { phrase: change.forbid } })
        : apiSend('DELETE', `${WORDS}/${change.allow}`),
    onSettled: () => client.invalidateQueries({ queryKey: ['npc', 'words'] }),
  });
}

/** Would an NPC be refused this text? */
export const useTestWords = () =>
  useMutation({
    mutationFn: (text: string) =>
      apiSend('POST', `${WORDS}/test`, { body: { text }, schema: zTestSpeechBlocklistResponse }),
  });

/** The last things done to the NPCs, from the panel or from the game. */
export const useInterventions = () =>
  useQuery({
    queryKey: ['npc', 'interventions'],
    queryFn: () => apiGet('/api/npc/interventions?limit=50', zListModerationAuditResponse),
    refetchInterval: 30_000,
  });

export const useNpcNames = (id: string) =>
  useQuery({
    queryKey: ['npc', 'npc', id, 'names'],
    queryFn: () => apiGet(`/api/npc/npcs/${encodeURIComponent(id)}/names`, zNpcNamesResponse),
  });
