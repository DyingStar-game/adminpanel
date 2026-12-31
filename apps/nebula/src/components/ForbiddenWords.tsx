import { useState } from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCan } from '@/hooks/useCan';
import { useForbiddenWords, useSetWord, useTestWords } from '~/hooks/useNpcWatch';
import { useNebulaText } from '~/i18n';

/** What no NPC may say: a sentence is tried, then a word forbidden, for all of them at once. */
export function ForbiddenWords() {
  const { n } = useNebulaText();
  const manages = useCan()('npc.manage');
  const { data, isError } = useForbiddenWords();
  const set = useSetWord();
  const test = useTestWords();
  const [text, setText] = useState('');
  const said = text.trim();
  return (
    <section aria-label={n('watch.words')} className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{n('watch.words')}</h3>
      <Input
        value={text}
        maxLength={200}
        aria-label={n('watch.phrase')}
        placeholder={n('watch.phrase')}
        onChange={(event) => {
          setText(event.target.value);
          test.reset();
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={!said} onClick={() => test.mutate(said)}>
          {n('watch.try')}
        </Button>
        {manages && (
          <Button
            size="sm"
            variant="outline"
            disabled={!said || set.isPending}
            onClick={() => set.mutate({ forbid: said }, { onSuccess: () => setText('') })}
          >
            {n('watch.forbid')}
          </Button>
        )}
      </div>
      {test.data && (
        <p role="status" className="text-sm">
          {n(test.data.blocked ? 'watch.blocked' : 'watch.allowed')}
        </p>
      )}
      {(set.isError || isError) && (
        <p role="alert" className="text-sm text-destructive">
          {n(isError ? 'desk.unavailable' : 'watch.failed')}
        </p>
      )}
      {data?.items.length === 0 && <p className="text-sm text-fg-2">{n('watch.noWord')}</p>}
      <ul className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
        {data?.items.map(({ id, phrase, addedBy }) => (
          <li
            key={String(id)}
            title={addedBy ?? undefined}
            className="flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs"
          >
            {phrase}
            {manages && (
              <button
                type="button"
                aria-label={n('watch.allow', { phrase })}
                title={n('watch.allow', { phrase })}
                onClick={() => set.mutate({ allow: String(id) })}
                className="text-fg-3 hover:text-foreground"
              >
                <XIcon size={12} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
