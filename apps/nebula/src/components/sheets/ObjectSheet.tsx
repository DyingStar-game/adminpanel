import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useItemActions } from '@/stores/itemActions';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import type { Mark } from '~/lib/marks';
import { Sheet } from './Sheet';

/** Anything else the game saves there: its page, and what may be done to it. */
export function ObjectSheet({ mark, where, body }: { mark: Mark; where: string; body: Body }) {
  const { n } = useNebulaText();
  const can = useCan();
  const { edit, duplicate, remove } = useItemActions();
  return (
    <Sheet
      kind={n(`kinds.${mark.kind}`)}
      title={mark.name ?? mark.objectType}
      sentence={n('object.sentence', { type: mark.objectType })}
      footer={where}
      actions={
        <>
          <Button size="sm" asChild>
            <Link to="/items/$uuid" params={{ uuid: mark.id }}>
              {n('object.page')}
            </Link>
          </Button>
          {can('persistence.write') && (
            <>
              <Button size="sm" variant="outline" onClick={() => edit(mark.id)}>
                {n('object.edit')}
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link to="/map/$uuid" params={{ uuid: body.id }} search={{ selected: mark.id }}>
                  {n('object.move')}
                </Link>
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="flex gap-4 text-sm">
        {can('persistence.write') && (
          <button
            type="button"
            className="text-link hover:underline"
            onClick={() => duplicate(mark.id)}
          >
            {n('object.duplicate')}
          </button>
        )}
        {can('persistence.delete') && (
          <button
            type="button"
            className="text-destructive hover:underline"
            onClick={() => remove(mark.id)}
          >
            {n('object.remove')}
          </button>
        )}
      </div>
    </Sheet>
  );
}
