import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useMessagePlayer } from '~/hooks/usePeople';
import { useNebulaText } from '~/i18n';

const MAX = 500;

/** A word to a player in game, shown on their screen: gone if they are not there to read it. */
export function MessagePlayer({
  id,
  name,
  onDone,
}: {
  id: string;
  name: string;
  onDone: () => void;
}) {
  const { n } = useNebulaText();
  const [text, setText] = useState('');
  const tell = useMessagePlayer(id);
  if (tell.data?.delivered)
    return (
      <p role="status" className="text-sm text-success">
        {n('player.told', { name })}
      </p>
    );
  return (
    <form
      className="flex flex-col gap-2 rounded-lg border border-line-strong p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) tell.mutate(text.trim());
      }}
    >
      <Textarea
        value={text}
        maxLength={MAX}
        aria-label={n('player.write')}
        placeholder={n('player.writeHint')}
        onChange={(event) => setText(event.target.value)}
      />
      <p className="text-xs text-fg-3">{n('player.writeEffect', { name })}</p>
      {(tell.isError || tell.data) && (
        <p role="alert" className="text-sm text-destructive">
          {n(tell.isError ? 'desk.failed' : 'player.notThere', { name })}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!text.trim() || tell.isPending}>
          {n('player.sendMessage')}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          {n('desk.back')}
        </Button>
      </div>
    </form>
  );
}
