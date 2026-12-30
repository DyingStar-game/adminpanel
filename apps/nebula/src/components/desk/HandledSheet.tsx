import { Button } from '@/components/ui/button';
import { useNebulaText } from '~/i18n';
import { Sheet } from '../sheets/Sheet';

/** In place of what has just been handled, by oneself or by someone else: on to the next. */
export function HandledSheet({
  kind,
  next,
}: {
  kind: string;
  /** Null: nothing waits any more. */
  next: { name: string; open: () => void } | null;
}) {
  const { n } = useNebulaText();
  return (
    <Sheet
      kind={kind}
      title={n('desk.handled')}
      sentence={next ? n('desk.nextIs', { name: next.name }) : n('attention.none')}
      actions={
        next && (
          <Button size="sm" onClick={next.open}>
            {n('desk.next')}
          </Button>
        )
      }
    />
  );
}
