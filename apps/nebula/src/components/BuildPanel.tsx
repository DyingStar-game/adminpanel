import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { useSceneOptions } from '@/hooks/useScenes';
import { useNebulaText } from '~/i18n';
import { NOWHERE } from '~/lib/placing';
import { plain } from '~/lib/search';
import { readable, typeText } from '~/lib/words';
import { useView } from '~/stores/view';
import { DeskRow } from './desk/DeskRow';
import { ListPanel } from './ListPanel';

const ROWS = 50;
/** Nobody builds a world or a person. */
const NOT_BUILT = ['star', 'planet', 'player'];

/** What can be built, the most common first: one picks it, then clicks the ground. */
export function BuildPanel() {
  const { n } = useNebulaText();
  const place = useView((s) => s.place);
  const [filter, setFilter] = useState('');
  const scenes = useSceneOptions();
  const wanted = plain(filter.trim());
  // Counting what the game holds takes a moment: until then, nothing says what is used.
  const counted = scenes.some((s) => s.count > 0);
  const found = scenes
    .filter((s) => !NOT_BUILT.includes(s.objectType))
    .filter((s) => plain(`${readable(s.scenename)} ${typeText(n, s.objectType)}`).includes(wanted))
    .sort((a, b) => b.count - a.count || a.scenename.localeCompare(b.scenename));
  return (
    <ListPanel title={n('tools.place')}>
      <p className="text-sm text-fg-2">{n('placing.choose')}</p>
      <Input
        type="search"
        value={filter}
        placeholder={n('list.filter')}
        aria-label={n('list.filter')}
        onChange={(event) => setFilter(event.target.value)}
      />
      <ul className="-mx-2 min-h-0 overflow-y-auto">
        {found.slice(0, ROWS).map(({ scenename, objectType, count }) => (
          <li key={`${objectType}/${scenename}`}>
            <DeskRow
              title={readable(scenename)}
              detail={objectType ? typeText(n, objectType) : counted ? n('placing.never') : '…'}
              aside={count || null}
              picked={false}
              onPick={() =>
                place({
                  ...NOWHERE,
                  act: 'new',
                  of: null,
                  name: readable(scenename),
                  scene: { scenename, objectType },
                })
              }
            />
          </li>
        ))}
      </ul>
      {found.length > ROWS && (
        <p className="text-xs text-fg-3">{n('list.shown', { shown: ROWS, total: found.length })}</p>
      )}
    </ListPanel>
  );
}
