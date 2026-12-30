import { useDeferredValue, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useNebulaText } from '~/i18n';

/** Rows shown: the others are found by their name. */
const ROWS = 50;

export interface PickedVillage {
  id: string;
  name: string;
  /** What tells it from the others here: what it holds, why it is refused. */
  note?: string;
}

interface VillagePickerProps {
  villages: readonly PickedVillage[];
  picked: ReadonlySet<string>;
  onChange: (picked: ReadonlySet<string>) => void;
}

/** Several villages, by their name, or all those the filter keeps in one click. */
export function VillagePicker({ villages, picked, onChange }: VillagePickerProps) {
  const { n } = useNebulaText();
  const [filter, setFilter] = useState('');
  const wanted = useDeferredValue(filter.trim().toLowerCase());
  const kept = villages.filter((v) => v.name.toLowerCase().includes(wanted));
  const all = kept.length > 0 && kept.every((v) => picked.has(v.id));
  const toggle = (ids: readonly string[], on: boolean) => {
    const next = new Set(picked);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    onChange(next);
  };
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <Input
        type="search"
        value={filter}
        placeholder={n('pick.filter')}
        aria-label={n('pick.filter')}
        onChange={(event) => setFilter(event.target.value)}
      />
      <div className="flex items-center justify-between gap-2 text-xs text-fg-2">
        <span role="status">{n('pick.count', { count: picked.size })}</span>
        <Button
          variant="ghost"
          size="sm"
          disabled={kept.length === 0}
          onClick={() =>
            toggle(
              kept.map((v) => v.id),
              !all,
            )
          }
        >
          {n(all ? 'pick.none' : 'pick.all', { count: kept.length })}
        </Button>
      </div>
      <ul className="max-h-56 overflow-y-auto">
        {kept.slice(0, ROWS).map((v) => (
          <li key={v.id}>
            <label className="flex items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-white/5">
              <input
                type="checkbox"
                className="accent-link"
                checked={picked.has(v.id)}
                onChange={(event) => toggle([v.id], event.target.checked)}
              />
              <span className="min-w-0 flex-1 truncate">{v.name}</span>
              {v.note && <span className="shrink-0 text-xs text-fg-3">{v.note}</span>}
            </label>
          </li>
        ))}
      </ul>
      {kept.length > ROWS && (
        <p className="text-xs text-fg-3">{n('pick.more', { count: kept.length - ROWS })}</p>
      )}
    </div>
  );
}
