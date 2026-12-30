import { useState } from 'react';
import { XIcon } from 'lucide-react';
import {
  JOURNAL_SECTIONS,
  JOURNAL_SECTION_IDS,
  type JournalSection,
} from '@dyingstar-admin/schemas';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useJournal } from '~/hooks/useJournal';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { JournalLine } from './JournalLine';
import { LIST_PLACE, Panel } from './Panel';

/** The staff's common journal: what was changed from the panel, whatever the service. */
export function JournalPanel() {
  const { n } = useNebulaText();
  const can = useCan();
  const openDesk = useView((s) => s.openDesk);
  const [section, setSection] = useState<JournalSection>();
  const { data, isError, hasNextPage, fetchNextPage, isFetchingNextPage } = useJournal({ section });
  const entries = data?.pages.flatMap((p) => p.entries) ?? [];
  const mine = JOURNAL_SECTION_IDS.filter((id) => can(JOURNAL_SECTIONS[id]));
  return (
    <Panel aria-label={n('journal.title')} className={LIST_PLACE}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{n('journal.title')}</h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={n('journal.close')}
          title={n('journal.close')}
          onClick={() => openDesk(null)}
        >
          <XIcon />
        </Button>
      </div>
      <p className="text-sm text-fg-2">{n('journal.lead')}</p>
      <select
        aria-label={n('journal.section')}
        value={section ?? ''}
        onChange={(event) =>
          setSection(JOURNAL_SECTION_IDS.find((id) => id === event.target.value))
        }
        className="rounded-md border bg-transparent px-2 py-1.5 text-sm"
      >
        <option value="">{n('journal.all')}</option>
        {mine.map((id) => (
          <option key={id} value={id}>
            {n(`journal.sections.${id}`)}
          </option>
        ))}
      </select>
      {(isError || (data && entries.length === 0)) && (
        <p role="status" className="text-sm text-fg-2">
          {n(isError ? 'journal.failed' : 'journal.empty')}
        </p>
      )}
      <ul className="-mr-2 min-h-0 overflow-y-auto pr-2">
        {entries.map((entry) => (
          <li key={entry.id}>
            <JournalLine entry={entry} />
          </li>
        ))}
        {hasNextPage && (
          <li>
            <Button
              variant="ghost"
              size="sm"
              disabled={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
            >
              {n('journal.older')}
            </Button>
          </li>
        )}
      </ul>
      {data?.pages[0]?.days === null && <p className="text-xs text-fg-3">{n('journal.brief')}</p>}
    </Panel>
  );
}
