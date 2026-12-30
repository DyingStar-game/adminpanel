import { Link } from '@tanstack/react-router';
import { useItem, useItemsPage } from '@/hooks/queries';
import { itemLabel } from '@/lib/itemLabel';
import { useNebulaText } from '~/i18n';
import { typeText } from '~/lib/words';

const SHOWN = 6;
const LINK = 'truncate text-link hover:underline';

interface ObjectContentsProps {
  id: string;
  /** What it is placed in, when that is not the body itself. */
  holder: string | undefined;
}

/** What a thing is in, and what is in it: from one to the next, without the tree. */
export function ObjectContents({ id, holder }: ObjectContentsProps) {
  const { n } = useNebulaText();
  const around = useItem(holder).data;
  const { data } = useItemsPage({ parentId: id }, 1, SHOWN);
  const left = data ? data.total - data.items.length : 0;
  if (!around && !data?.total) return null;
  return (
    <section className="flex flex-col gap-1.5 text-sm">
      {around && (
        <p className="text-fg-2">
          {n('object.in')}{' '}
          <Link to="/items/$uuid" params={{ uuid: around.object_uuid }} className={LINK}>
            {itemLabel(around)}
          </Link>
        </p>
      )}
      {!!data?.total && (
        <>
          <h3 className="font-medium">{n('object.inside', { count: data.total })}</h3>
          <ul className="flex flex-col gap-1">
            {data.items.map((item) => (
              <li key={item.object_uuid} className="flex justify-between gap-3">
                <Link to="/items/$uuid" params={{ uuid: item.object_uuid }} className={LINK}>
                  {itemLabel(item)}
                </Link>
                <span className="shrink-0 text-xs text-fg-3">{typeText(n, item.object_type)}</span>
              </li>
            ))}
            {left > 0 && <li className="text-xs text-fg-3">{n('desk.later', { count: left })}</li>}
          </ul>
        </>
      )}
    </section>
  );
}
