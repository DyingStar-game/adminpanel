import { useState } from 'react';
import { directionOf, latLonOf, NOTE_MAX } from '@dyingstar-admin/schemas';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useNoteActions, useNotes } from '~/hooks/useTeam';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { ago } from '~/lib/words';
import { useView } from '~/stores/view';
import { ListPanel } from './ListPanel';

/** Metres a pixel covers when brought to a note: the neighbourhood it speaks of. */
const CLOSE = 2;

/** The words the team left on this world, and leaving one: a click on the ground, a sentence. */
export function NotesPanel({ body }: { body: Body | undefined }) {
  const { n, locale } = useNebulaText();
  const notes = useNotes(body?.id);
  const { noting, note, flyTo } = useView();
  return (
    <ListPanel title={n('notes.title')}>
      <p className="text-sm text-fg-2">{n('notes.lead')}</p>
      {noting && body ? (
        <Writing body={body} />
      ) : (
        <Button size="sm" className="self-start" onClick={() => note({ at: null })}>
          {n('notes.leave')}
        </Button>
      )}
      <ul className="-mr-2 flex min-h-0 flex-col gap-1 overflow-y-auto pr-2">
        {notes.map((of) => (
          <li key={of.id}>
            <button
              type="button"
              className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-white/5"
              onClick={() => flyTo({ kind: 'note', id: of.id }, directionOf(of.lat, of.lon), CLOSE)}
            >
              <span className="line-clamp-2">{of.text}</span>
              <span className="text-xs text-fg-3">
                {of.name ?? of.user} · {ago(of.at, locale)}
              </span>
            </button>
          </li>
        ))}
        {notes.length === 0 && <li className="text-sm text-fg-3">{n('notes.none')}</li>}
      </ul>
    </ListPanel>
  );
}

function Writing({ body }: { body: Body }) {
  const { n } = useNebulaText();
  const { noting, note } = useView();
  const { write } = useNoteActions(body.id);
  const [text, setText] = useState('');
  const at = noting?.at;
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line-strong p-3">
      <p role="status" className="text-sm text-fg-2">
        {n(at ? 'notes.again' : 'notes.click')}
      </p>
      <Textarea
        aria-label={n('notes.text')}
        placeholder={n('notes.text')}
        value={text}
        maxLength={NOTE_MAX}
        onChange={(event) => setText(event.target.value)}
      />
      {write.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('desk.failed')}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={!at || !text.trim() || write.isPending}
          onClick={() => {
            if (!at) return;
            write.mutate(
              { bodyId: body.id, ...latLonOf(at), text },
              { onSuccess: () => note(null) },
            );
          }}
        >
          {n('notes.leave')}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => note(null)}>
          {n('desk.back')}
        </Button>
      </div>
    </div>
  );
}
