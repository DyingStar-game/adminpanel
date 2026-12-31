import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChangedMeanwhileSchema,
  directionOf,
  ErrorCode,
  TeamLiveSchema,
  TeamNoteSchema,
  TeamNotesSchema,
  type JournalEntry,
  type NewTeamNote,
  type TeamLive,
} from '@dyingstar-admin/schemas';
import { toast } from 'sonner';
import { apiGet, apiSend, writes } from '@/lib/api';
import { useNebulaText, type NebulaText } from '~/i18n';
import { actionKey, subjectOfEntry } from '~/lib/journal';
import { affectedBy, lookOf } from '~/lib/team';
import { seen, useTeam, watching } from '~/stores/team';
import { useView } from '~/stores/view';

const EVERY_MS = 5000;
const NOTES_MS = 30_000;
/** Beyond, they are counted: a screen full of messages tells nothing. */
const TOLD_ONE_BY_ONE = 3;
const LIVE = ['team', 'live'];

const say = (n: NebulaText, entry: JournalEntry) => {
  const key = actionKey(entry);
  return `${entry.user ?? n('journal.someone')} ${key ? n(key) : entry.action}`;
};

/**
 * Who else is there. One call says where one looks and brings what the others did: kept to a hidden
 * tab, it stops, and one is gone after half a minute.
 */
const useLive = () =>
  useQuery({
    queryKey: LIVE,
    queryFn: async (): Promise<TeamLive> => {
      const look = lookOf(useView.getState(), watching.camera);
      const body = { look, discreet: useTeam.getState().discreet, after: seen.last };
      return (await apiSend('POST', '/api/team/live', {
        body,
        schema: TeamLiveSchema,
      })) as TeamLive;
    },
    refetchInterval: EVERY_MS,
    staleTime: 0,
    retry: false,
  });

export const useColleagues = () => useLive().data?.people ?? [];

/** Tells what the others change, reads it again, and follows the one chosen. Mounted once. */
export function useTeamwork() {
  const { n } = useNebulaText();
  const client = useQueryClient();
  const { data } = useLive();

  useEffect(() => {
    // The first answer only says where one starts from.
    const first = seen.last === null;
    if (!data) return;
    seen.last = data.last;
    if (first) seen.opened = data.last;
    const { news } = data;
    if (news.length === 0) return;
    for (const key of affectedBy(news)) void client.invalidateQueries({ queryKey: [key] });
    if (news.length > TOLD_ONE_BY_ONE) {
      toast(n('team.changes', { count: news.length }), {
        action: { label: n('team.see'), onClick: () => useView.getState().openDesk('journal') },
      });
      return;
    }
    for (const entry of [...news].reverse()) {
      const subject = subjectOfEntry(entry);
      toast(say(n, entry), {
        id: entry.id,
        ...(entry.reason ? { description: entry.reason } : {}),
        ...(subject
          ? { action: { label: n('team.see'), onClick: () => useView.getState().goTo(subject) } }
          : {}),
      });
    }
    // `n` changes with the language only: the same news is not told again for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, client]);

  // What is opened now is seen as it is now.
  useEffect(
    () =>
      useView.subscribe((now, before) => {
        if (now.selection !== before.selection || now.desk !== before.desk) seen.opened = seen.last;
      }),
    [],
  );

  useEffect(() => {
    writes.headers = (): Record<string, string> =>
      seen.opened ? { 'X-Seen-Change': seen.opened } : {};
    writes.refused = ({ code, details }) => {
      if (code !== ErrorCode.changedMeanwhile) return;
      const change = ChangedMeanwhileSchema.safeParse(details).data?.change;
      if (!change) return;
      toast.warning(say(n, change), { id: change.id, description: n('team.meanwhile') });
      for (const key of affectedBy([change])) void client.invalidateQueries({ queryKey: [key] });
      // Told of it, one may go on.
      seen.opened = change.id;
    };
    return () => {
      writes.headers = () => ({});
      writes.refused = () => undefined;
    };
  }, [n, client]);

  const following = useTeam((s) => s.following);
  const leader = data?.people.find((p) => p.user === following);
  const place = JSON.stringify(leader?.look ?? null);
  useEffect(() => {
    if (!following || !data) return;
    if (!leader) return useTeam.getState().follow(null);
    const { look } = leader;
    if (!look) return useView.getState().leaveBody();
    useView.getState().accompany({
      bodyId: look.bodyId,
      subject: look.subject,
      selection: look.selection as never,
      target: { at: directionOf(look.lat, look.lon), metresPerPixel: look.metresPerPixel },
    });
    // Moves when they do, not at each answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [following, place, !data, !leader]);
}

const notesKey = (bodyId: string | undefined) => ['team', 'notes', bodyId];

/** The notes the team left on a body. */
export const useNotes = (bodyId: string | undefined) =>
  useQuery({
    queryKey: notesKey(bodyId),
    queryFn: () =>
      apiGet(`/api/team/notes?body=${encodeURIComponent(bodyId ?? '')}`, TeamNotesSchema),
    enabled: !!bodyId,
    refetchInterval: NOTES_MS,
  }).data?.notes ?? [];

export function useNoteActions(bodyId: string) {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: notesKey(bodyId) });
  return {
    write: useMutation({
      mutationFn: (body: NewTeamNote) =>
        apiSend('POST', '/api/team/notes', { body, schema: TeamNoteSchema }),
      onSuccess,
    }),
    erase: useMutation({
      mutationFn: (id: string) => apiSend('DELETE', `/api/team/notes/${id}`),
      onSuccess,
    }),
  };
}
