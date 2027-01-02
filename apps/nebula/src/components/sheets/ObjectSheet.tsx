import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useItem } from '@/hooks/queries';
import { useCan } from '@/hooks/useCan';
import { useItemActions } from '@/stores/itemActions';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { factsOf } from '~/lib/facts';
import type { Mark } from '~/lib/marks';
import { NOWHERE } from '~/lib/placing';
import { mineralText, readable, typeText } from '~/lib/words';
import { useView } from '~/stores/view';
import { CrateFate } from './CrateFate';
import { ObjectContents } from './ObjectContents';
import { Machines } from './Machines';
import { Sheet } from './Sheet';

/** Anything else the game saves there: its page, and what may be done to it. */
export function ObjectSheet({ mark, where, body }: { mark: Mark; where: string; body: Body }) {
  const { n, locale } = useNebulaText();
  const { data: item } = useItem(mark.id, { live: true });
  const { figures, mineral, sentence, name } = factsOf(mark.objectType, item?.object_data, locale);
  const holds = mineral && mineralText(n, mineral);
  const can = useCan();
  const { edit, remove } = useItemActions();
  const place = useView((s) => s.place);
  const parent = item?.object_data.parent_id;
  const holder = useItem(parent && parent !== body.id ? parent : undefined).data;
  const scene = item?.object_data.scenename;
  const title =
    mark.name ??
    name ??
    holds ??
    (typeof scene === 'string' ? readable(scene) : typeText(n, mark.objectType));
  return (
    <Sheet
      kind={typeText(n, mark.objectType)}
      title={title}
      sentence={
        holds
          ? n('object.holds', { mineral: holds })
          : n(sentence ?? 'object.sentence', { type: typeText(n, mark.objectType) })
      }
      figures={figures.map(({ label, value }) => ({ label: n(label), value }))}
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
              {(['move', 'copy'] as const).map((act) => (
                <Button
                  key={act}
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    place({ ...NOWHERE, act, of: { kind: mark.kind, id: mark.id }, name: title })
                  }
                >
                  {n(`object.${act}`)}
                </Button>
              ))}
            </>
          )}
        </>
      }
    >
      {item && mark.objectType === 'crate_container' && (
        <CrateFate data={item.object_data} kept={!!holder} />
      )}
      <Machines id={mark.id} />
      {item && <ObjectContents item={item} holder={holder ?? undefined} />}
      {can('persistence.delete') && (
        <button
          type="button"
          className="self-start text-sm text-destructive hover:underline"
          onClick={() => remove(mark.id)}
        >
          {n('object.remove')}
        </button>
      )}
    </Sheet>
  );
}
