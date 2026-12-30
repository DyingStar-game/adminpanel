import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchIcon } from 'lucide-react';
import { useNavigate, type NavigateOptions } from '@tanstack/react-router';
import { useItemSearch } from '@/hooks/useItemSearch';
import { useCorporations } from '@/hooks/useOrganisations';
import { usePeople } from '~/hooks/usePeople';
import { useResources } from '~/hooks/useResources';
import { cn } from '@/lib/cn';
import { useAccess } from '~/hooks/useAccess';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { find, type Finding } from '~/lib/search';
import type { Body } from '~/lib/bodies';
import { SUBJECTS } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { typeText } from '~/lib/words';

/** Corporations found at most, beside everything else. */
const CORPORATIONS = 4;

/** One field for places, people and screens: what is picked is where one lands. */
export function UniversalSearch({ bodies, world }: { bodies: Body[]; world: World }) {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const access = useAccess();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const { bodyId, goTo, follow, enterBody, openDesk } = useView();

  const resources = useResources(
    access({ service: 'universesimulator', permission: 'simulation.view' }),
  );
  const known = useMemo<Finding[]>(
    () => [
      ...bodies
        .filter((b) => !b.star)
        .map((b) => ({ id: b.id, group: 'bodies' as const, label: b.name, hint: '' })),
      ...world.hierarchy.powers.map((p) => ({
        id: p.id,
        group: 'powers' as const,
        label: p.name,
        hint: t(`moderation.player.political.${p.level}`),
      })),
      ...resources.map((r) => ({
        id: r.id,
        group: 'resources' as const,
        label: r.label,
        hint: n(`nature.${r.nature}`),
      })),
      ...world.marks
        .filter((m) => m.name)
        .map((m) => ({
          id: m.id,
          group: 'places' as const,
          label: m.name ?? '',
          hint: typeText(n, m.objectType),
          mark: m,
        })),
      ...SUBJECTS.flatMap((subject) =>
        subject.tools.filter(access).map((tool) => ({
          id: tool.label,
          group: 'screens' as const,
          label: n(tool.label),
          hint: n(`subjects.${subject.id}`),
          tool,
        })),
      ),
    ],
    [bodies, world.marks, world.hierarchy, resources, access, n, t],
  );
  const here = useMemo(() => find(known, query), [known, query]);
  // Beyond the map: every object the game saves, when nothing here answers.
  const reads = access({ service: 'persistence', permission: 'persistence.read' });
  const elsewhere = useItemSearch(reads && query.trim().length > 2 && here.length < 4 ? query : '');
  const moderates = access({ service: 'social', permission: 'social.moderate' });
  const people = usePeople(moderates ? query.trim() : '').data?.items ?? [];
  const corporations =
    useCorporations(query.trim(), 1, moderates && query.trim().length > 1).data?.items ?? [];
  const results: Finding[] = [
    ...here,
    ...people
      .filter((p) => !here.some((h) => h.id === p.playerId))
      .map((p) => ({
        id: p.playerId,
        group: 'people' as const,
        label: p.displayName,
        hint: n(`kinds.${p.entityType}`),
        person: p.entityType,
      })),
    ...(query.trim().length > 1 ? corporations : []).slice(0, CORPORATIONS).map((c) => ({
      id: c.id,
      group: 'corporations' as const,
      label: c.name,
      hint: c.ticker,
    })),
    ...elsewhere.results
      .filter((r) => ![...here.map((h) => h.id), ...people.map((p) => p.playerId)].includes(r.uuid))
      .map((r) => ({
        id: r.uuid,
        group: 'more' as const,
        label: r.label,
        hint: r.hint ?? (r.objectType && typeText(n, r.objectType)),
      })),
  ];

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest('input, textarea, [contenteditable]');
      if (event.key !== '/' || typing) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', focus);
    return () => window.removeEventListener('keydown', focus);
  }, []);

  const open = (finding: Finding) => {
    setQuery('');
    input.current?.blur();
    if (finding.group === 'bodies') {
      enterBody(finding.id);
      void navigate({ to: '/' });
    } else if (finding.group === 'powers') {
      goTo({ kind: 'power', id: finding.id }, 'territory');
      void navigate({ to: '/' });
    } else if (finding.group === 'corporations') {
      goTo({ kind: 'corporation', id: finding.id }, 'economy');
      void navigate({ to: '/' });
    } else if (finding.group === 'resources') {
      follow(finding.id);
      void navigate({ to: '/' });
    } else if (finding.mark) {
      const { kind, id } = finding.mark;
      goTo({ kind, id }, SUBJECTS.find((s) => s.marks[0] === kind)?.id);
      void navigate({ to: '/' });
    } else if (finding.person) {
      goTo({ kind: finding.person, id: finding.id });
      void navigate({ to: '/' });
    } else if (finding.tool?.desk) {
      openDesk(finding.tool.desk);
      void navigate({ to: '/' });
    } else if (finding.tool) {
      const { to, ofBody, search } = finding.tool;
      void navigate({
        to,
        ...(ofBody ? { params: { uuid: bodyId ?? '' } } : {}),
        search: search?.(bodyId ?? undefined) ?? {},
      } as NavigateOptions);
    } else void navigate({ to: '/items/$uuid', params: { uuid: finding.id } });
  };
  const shown = query.trim() !== '';
  const current = Math.min(active, results.length - 1);
  return (
    <div className="relative">
      <SearchIcon
        size={16}
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-fg-3"
      />
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-expanded={shown}
        aria-controls="nebula-search"
        aria-label={n('bar.search')}
        placeholder={n('bar.search')}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') setActive(Math.min(current + 1, results.length - 1));
          else if (event.key === 'ArrowUp') setActive(Math.max(current - 1, 0));
          else if (event.key === 'Enter' && results[current]) open(results[current]);
          else if (event.key === 'Escape') {
            setQuery('');
            input.current?.blur();
          } else return;
          event.preventDefault();
        }}
        className="h-10 w-full rounded-xl border border-line-strong bg-surface-2/90 pr-10 pl-11 text-sm outline-none placeholder:text-fg-3 focus:border-link"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded border border-line-strong px-1.5 text-xs text-fg-3">
        /
      </kbd>
      {shown && (
        <ul
          id="nebula-search"
          role="listbox"
          className="absolute inset-x-0 top-12 max-h-96 overflow-y-auto rounded-xl border bg-popover p-1.5 shadow-xl"
        >
          {results.map((result, i) => (
            <li key={`${result.group}/${result.id}`} role="option" aria-selected={i === current}>
              {(i === 0 || results[i - 1]?.group !== result.group) && (
                <p className="px-2 pt-2 pb-1 text-xs text-fg-3">{n(`search.${result.group}`)}</p>
              )}
              <button
                type="button"
                tabIndex={-1}
                // Before the field loses the focus.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => open(result)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-white/5',
                  i === current && 'bg-white/8',
                )}
              >
                <span className="truncate">{result.label}</span>
                <span className="shrink-0 text-xs text-fg-3">{result.hint}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="p-2 text-sm text-fg-2">{elsewhere.loading ? '…' : n('search.empty')}</li>
          )}
        </ul>
      )}
    </div>
  );
}
