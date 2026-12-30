import { Button } from '@/components/ui/button';
import { useDoings, type DoingsFilter } from '~/hooks/useDoings';
import { useNebulaText } from '~/i18n';
import { DoingLines } from './DoingLines';

interface DoingsProps extends DoingsFilter {
  villages?: ReadonlyMap<string, string>;
}

/** What players did, of all of them, of one, or in one village; the older ones when asked. */
export function Doings({ villages, ...filter }: DoingsProps) {
  const { n } = useNebulaText();
  const { data, isError, hasNextPage, fetchNextPage, isFetchingNextPage } = useDoings(filter);
  if (isError) return <p className="text-sm text-fg-2">{n('desk.unavailable')}</p>;
  if (!data) return null;
  const doings = data.pages.flatMap((page) => page.items);
  if (doings.length === 0) return <p className="text-sm text-fg-2">{n('doings.none')}</p>;
  return (
    <>
      <DoingLines
        doings={doings}
        currency={data.pages[0]?.currency ?? ''}
        ofOne={!!filter.player}
        {...(villages ? { villages } : {})}
      />
      {hasNextPage && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {n('journal.older')}
        </Button>
      )}
    </>
  );
}
