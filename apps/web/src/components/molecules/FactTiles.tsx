import type { ReactNode } from 'react';

export interface Fact {
  label: string;
  value: ReactNode;
  hint?: string | undefined;
}

/**
 * Key figures as framed tiles (community stats, a player's reputation and playtime): four a row
 * at most, fewer where there is less room, in a page as in a narrow sheet.
 */
export function FactTiles({ facts }: { facts: Fact[] }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(max(9rem,(100%-2.25rem)/4),1fr))] gap-3">
      {facts.map((fact) => (
        <div key={fact.label} className="flex flex-col gap-1 rounded-lg border px-4 py-3">
          <dt className="text-xs text-fg-3">{fact.label}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{fact.value}</dd>
          {fact.hint && <dd className="text-xs text-fg-3">{fact.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
