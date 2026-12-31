import { useCan } from '@/hooks/useCan';
import { useSession } from '@/hooks/useSession';
import { useNoteActions, useNotes } from '~/hooks/useTeam';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { ago } from '~/lib/words';
import { useView } from '~/stores/view';
import { ConfirmButton } from '../ConfirmButton';
import { Sheet } from './Sheet';

/** A note left on the ground: what it says, by whom; taken away once dealt with. */
export function NoteSheet({ id, body }: { id: string; body: Body }) {
  const { n, locale } = useNebulaText();
  const can = useCan();
  const { me } = useSession();
  const select = useView((s) => s.select);
  const { erase } = useNoteActions(body.id);
  const note = useNotes(body.id).find((of) => of.id === id);
  if (!note) return null;
  const mine = me?.user?.username === note.user;
  return (
    <Sheet
      kind={n('notes.one')}
      title={note.name ?? note.user}
      sentence={<span className="whitespace-pre-wrap">{note.text}</span>}
      footer={ago(note.at, locale)}
      actions={
        (mine || can('persistence.delete')) && (
          <ConfirmButton
            label={n('notes.erase')}
            effect={n('notes.eraseEffect')}
            confirm={n('notes.erase')}
            cancel={n('desk.back')}
            pending={erase.isPending}
            onConfirm={() => erase.mutate(id, { onSuccess: () => select(null) })}
          />
        )
      }
    />
  );
}
