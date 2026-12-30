import type { JournalEntry } from '@dyingstar-admin/schemas';
import { useNebulaText } from '~/i18n';
import { actionKey, subjectOfEntry } from '~/lib/journal';
import { momentText } from '~/lib/words';
import { useView } from '~/stores/view';

/** Who did what, when and why; a click opens what it was done to, when the map has it. */
export function JournalLine({ entry }: { entry: JournalEntry }) {
  const { n, locale } = useNebulaText();
  const select = useView((s) => s.select);
  const key = actionKey(entry);
  const subject = entry.count === 1 ? subjectOfEntry(entry) : null;
  const words = (
    <>
      <span className="font-medium">{entry.user ?? n('journal.someone')}</span>{' '}
      {key ? n(key) : entry.action}
      {entry.name && ` : ${entry.name}`}
      {entry.count > 1 && <span className="text-fg-2 tabular-nums"> ×{entry.count}</span>}
    </>
  );
  return (
    <div className="px-2 py-1.5 text-sm">
      {subject ? (
        <button
          type="button"
          onClick={() => select(subject)}
          className="text-left underline-offset-4 hover:underline"
        >
          {words}
        </button>
      ) : (
        <p>{words}</p>
      )}
      {entry.reason && <p className="text-fg-2">« {entry.reason} »</p>}
      <p className="text-xs text-fg-3">
        {momentText(entry.at, locale)}
        {entry.status >= 400 && <span className="text-destructive"> · {n('journal.refused')}</span>}
      </p>
    </div>
  );
}
