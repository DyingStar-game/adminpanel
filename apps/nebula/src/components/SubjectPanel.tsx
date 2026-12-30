import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useHeat } from '~/hooks/useHeat';
import { useResources } from '~/hooks/useResources';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/simulation';
import { useAccess } from '~/hooks/useAccess';
import type { World } from '~/hooks/useWorld';
import { useNebulaText, type NebulaText } from '~/i18n';
import type { Heat } from '~/lib/heat';
import { compareHealth, nearest, type Mark } from '~/lib/marks';
import { subjectOf, type SubjectId } from '~/lib/subjects';
import { formatMass, statusText, typeText } from '~/lib/words';
import { byRank } from '~/lib/powers';
import { INK, markColor } from '~/map/palette';
import { useView, type Selection } from '~/stores/view';
import { LevelPicker } from './LevelPicker';
import { Panel } from './Panel';

/** Rows of a list, whatever the world holds: the rest is found by name. */
const ROWS = 50;
const ALL = 'all';

/** What a subject lists: the kinds it is about, without its landmarks. */
const LISTED: Record<SubjectId, readonly Mark['kind'][]> = {
  // Its powers come first, see below; then the villages nobody governs.
  territory: ['village'],
  economy: ['village'],
  npcs: ['npc'],
  players: ['player'],
  nature: ['herd', 'storm', 'lava', 'discovery'],
  objects: ['object', 'station', 'vehicle', 'depot', 'mine'],
};

/** A row: a thing on the map, or a power over part of it. */
interface Row {
  selection: Selection;
  name: string;
  note: string;
  color: string;
}

const pressing = (a: Mark, b: Mark) =>
  compareHealth(a.health ?? 'none', b.health ?? 'none') ||
  Number(b.live ?? false) - Number(a.live ?? false) ||
  Number(b.walking ?? false) - Number(a.walking ?? false) ||
  Number(!a.name) - Number(!b.name) ||
  (a.name ?? '').localeCompare(b.name ?? '', undefined, { numeric: true });

function summary(n: NebulaText, subject: SubjectId, marks: readonly Mark[], world: World): string {
  if (subject === 'npcs') {
    return n('summary.npcs', {
      live: marks.filter((m) => m.live).length,
      moving: marks.filter((m) => m.walking).length,
    });
  }
  if (subject === 'players' && world.online) {
    return n('summary.playersOnline', {
      online: marks.filter((m) => m.live).length,
      total: marks.length,
    });
  }
  if (subject === 'economy') {
    const short = marks.filter((m) => m.health === 'empty' || m.health === 'below').length;
    const carried = n('summary.trade', { count: world.network?.activeLegs.length ?? 0 });
    const stocks = `${short ? n('summary.villages', { count: short }) : n('summary.villagesOk')}.`;
    return world.then ? stocks : `${stocks} ${carried}.`;
  }
  if (subject === 'territory') {
    const powers = n('summary.territory', { count: world.hierarchy.powers.length });
    return marks.length
      ? `${powers}. ${n('summary.ungoverned', { count: marks.length })}.`
      : powers;
  }
  const count = subject === 'nature' ? marks.filter((m) => m.kind === 'herd').length : marks.length;
  return n(`summary.${subject}`, { count });
}

/** The subject at hand: one sentence, and the most pressing things. */
export function SubjectPanel({ world }: { world: World }) {
  const { n, locale } = useNebulaText();
  const access = useAccess();
  const {
    subject: id,
    selection,
    resource,
    setResource,
    follow,
    level,
    goTo,
    seeAll,
    select,
  } = useView();
  const { t } = useTranslation();
  const subject = subjectOf(id);
  const [open, setOpen] = useState(true);
  const [filter, setFilter] = useState('');
  const wanted = useDeferredValue(filter.trim().toLowerCase());
  const byStock = id === 'economy';
  const resources = useResources(byStock && access(subject));

  const heat = useHeat(world);

  const all = useMemo(
    () =>
      world.marks
        .filter((m) => LISTED[id].includes(m.kind))
        .filter((m) => id !== 'territory' || !world.hierarchy.get(world.communes.get(m.id)))
        .sort(
          (a, b) =>
            LISTED[id].indexOf(a.kind) - LISTED[id].indexOf(b.kind) ||
            hotter(heat, a, b) ||
            pressing(a, b),
        ),
    [world.marks, world.hierarchy, world.communes, id, heat],
  );
  const powers = useMemo(
    () =>
      id === 'territory'
        ? world.hierarchy.powers.filter((p) => !level || p.level === level).sort(byRank)
        : [],
    [world.hierarchy, id, level],
  );
  // Over a heat, what it is made of says more than the stocks.
  const carried = (mark: Mark) => {
    const kilos = heat?.id === 'transport' ? heat.values.get(mark.id) : undefined;
    if (kilos) return formatMass(kilos, locale);
    const factor = heat?.id === 'price' ? heat.values.get(mark.id) : undefined;
    return factor ? `× ${formatPrice(factor, locale)}` : undefined;
  };
  // Every village has its bar: which one it is tells more than its type.
  const villages = useMemo(
    () => world.marks.filter((m) => m.kind === 'village' && m.name),
    [world.marks],
  );
  const beside = (mark: Mark) => nearest(villages, mark.at, 1)?.mark.name ?? undefined;
  const matches = (text: string) => !wanted || text.toLowerCase().includes(wanted);
  const found = [
    ...powers.filter((p) => matches(p.name)).map((p) => ({ kind: 'power' as const, power: p })),
    ...all
      .filter((m) => matches(`${m.name ?? ''} ${typeText(n, m.objectType)} ${m.objectType}`))
      .map((m) => ({ kind: 'mark' as const, mark: m })),
  ];
  const rows = found.slice(0, ROWS).map((entry): Row =>
    entry.kind === 'power'
      ? {
          selection: { kind: 'power', id: entry.power.id },
          name: entry.power.name,
          note: t(`moderation.player.political.${entry.power.level}`),
          color: world.hierarchy.color(entry.power.id),
        }
      : {
          selection: { kind: entry.mark.kind, id: entry.mark.id },
          name: entry.mark.name ?? typeText(n, entry.mark.objectType),
          note:
            id === 'territory'
              ? n('territory.nobody')
              : (carried(entry.mark) ??
                (id === 'objects' ? beside(entry.mark) : undefined) ??
                note(n, entry.mark, world)),
          color: id === 'territory' ? INK.faint : markColor(entry.mark),
        },
  );

  if (!open) {
    return (
      <Panel className="top-20 left-5">
        <Button
          variant="ghost"
          size="icon"
          aria-label={n('list.expand')}
          title={n('list.expand')}
          onClick={() => setOpen(true)}
        >
          <ChevronRightIcon />
        </Button>
      </Panel>
    );
  }
  return (
    <Panel
      aria-label={n(`subjects.${id}`)}
      className="top-20 bottom-24 left-5 flex h-fit max-h-[calc(100dvh-11rem)] w-80 flex-col gap-3 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{n(`subjects.${id}`)}</h2>
          <p className="text-sm text-fg-2">{summary(n, id, all, world)}</p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={n('list.collapse')}
          title={n('list.collapse')}
          onClick={() => setOpen(false)}
        >
          <ChevronLeftIcon />
        </Button>
      </div>
      {id === 'territory' && <LevelPicker levels={world.hierarchy.levels} />}
      {byStock && resources.length > 0 && (
        <OptionSelect<string>
          label={n('list.resource')}
          value={resource ?? ALL}
          options={[
            { value: ALL, label: n('list.allResources') },
            ...resources.map((r) => ({
              value: r.id,
              // What is made comes under what it is made from.
              label: r.nature === 'refined' ? `↳ ${r.label}` : r.label,
            })),
          ]}
          onChange={(value) => {
            if (value !== ALL) return follow(value);
            setResource(undefined);
            if (selection?.kind === 'resource') select(null);
          }}
        />
      )}
      {byStock && resource && selection?.kind !== 'resource' && (
        <button
          type="button"
          onClick={() => follow(resource)}
          className="self-start text-sm text-link hover:underline"
        >
          {n('chain.open')}
        </button>
      )}
      {all.length + powers.length > 8 && (
        <Input
          type="search"
          value={filter}
          placeholder={n('list.filter')}
          aria-label={n('list.filter')}
          onChange={(event) => setFilter(event.target.value)}
        />
      )}
      <ul className="-mx-2 min-h-0 flex-1 overflow-y-auto">
        {rows.map((row) => (
          <li key={row.selection.id}>
            <button
              type="button"
              aria-current={selection?.id === row.selection.id || undefined}
              onClick={() => goTo(row.selection)}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm hover:bg-white/5',
                selection?.id === row.selection.id && 'bg-link-bg text-link',
              )}
            >
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-full"
                style={{ background: row.color }}
              />
              <span className="min-w-0 flex-1 truncate">{row.name}</span>
              <span className="shrink-0 text-xs text-fg-3">{row.note}</span>
            </button>
          </li>
        ))}
        {!world.loading && rows.length === 0 && (
          <li className="px-2 text-sm text-fg-3">{n('list.none')}</li>
        )}
      </ul>
      {found.length > 0 && (
        <div className="flex items-center justify-between gap-2 text-xs text-fg-3">
          <span>
            {found.length > rows.length &&
              n('list.shown', { shown: rows.length, total: found.length })}
          </span>
          <button type="button" className="shrink-0 text-link hover:underline" onClick={seeAll}>
            {n('list.seeAll')}
          </button>
        </div>
      )}
    </Panel>
  );
}

/** The hottest first, when the map shows heat. */
const hotter = (heat: Heat | null, a: Mark, b: Mark) =>
  (heat?.values.get(b.id) ?? 0) - (heat?.values.get(a.id) ?? 0);

function note(n: NebulaText, mark: Mark, world: World): string {
  if (mark.kind === 'village') {
    // Simulated, but it neither keeps nor uses what is looked at: that is no fault of its.
    return mark.health === 'none' && world.network?.villages.some((v) => v.id === mark.id)
      ? n('village.notNeeded')
      : n(`health.${mark.health ?? 'none'}`);
  }
  if (mark.live === false) return n('presence.offline');
  if (mark.kind === 'player' && world.online) {
    return n(`presence.${world.online.get(mark.id) ?? 'offline'}`);
  }
  if (mark.kind === 'npc') return statusText(n, world.states.get(mark.id));
  return mark.name ? typeText(n, mark.objectType) : '';
}
