import { ArrowLeftIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { formatAmount } from '@/lib/economy';
import { formatQuantity } from '@/lib/simulation';
import { useVillageLife } from '~/hooks/useVillageLife';
import { useNebulaText } from '~/i18n';
import { ageOf, movesOf, postText } from '~/lib/life';
import type { NetworkVillage } from '~/lib/marks';
import { AgeBar } from './AgeBar';
import { NotableLine } from './NotableLine';
import { CrowdSettings } from './CrowdSettings';
import { Sheet } from './Sheet';
import { VillagePost } from './VillagePost';

const WEEK = 7;
/** Notables shown at once, the oldest first. */
const SHOWN = 50;

/** The people of a village: who comes and goes, how they live, and who holds its posts. */
export function LifeSheet({ village, onBack }: { village: NetworkVillage; onBack: () => void }) {
  const { n, locale } = useNebulaText();
  const manages = useCan()('simulation.manage');
  const { data: life, isError } = useVillageLife(village.id);
  const days = life?.days.slice(0, WEEK) ?? [];
  const moves = movesOf(days);
  const change = moves.births + moves.arrivals - moves.deaths - moves.departures;
  const percent = (share: number) =>
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(share);
  const said = () => {
    if (isError) return n('folk.unavailable');
    if (!life) return n('folk.reading');
    if (days.length === 0) return n('folk.nothing');
    if (change === 0) return n('folk.steady', { count: days.length });
    return n(change > 0 ? 'folk.grows' : 'folk.shrinks', {
      count: days.length,
      people: formatQuantity(Math.abs(change), locale),
    });
  };
  const postsOf = (id: string) =>
    (life?.posts ?? []).filter((p) => p.holder === id).map((p) => postText(n, p.post));
  const [latest] = days;
  return (
    <Sheet
      kind={n('folk.title')}
      title={village.name}
      sentence={said()}
      figures={
        latest
          ? (['births', 'deaths', 'arrivals', 'departures'] as const).map((move) => ({
              value: formatQuantity(moves[move], locale),
              label: n(`folk.${move}`),
            }))
          : []
      }
      actions={
        <Button size="sm" variant="ghost" onClick={onBack}>
          <ArrowLeftIcon aria-hidden />
          {n('forecast.leave')}
        </Button>
      }
      footer={n('folk.source')}
    >
      {latest && <AgeBar ages={latest} />}
      {life?.economy && (
        <p className="text-sm text-fg-2">
          {n('folk.work', { share: percent(life.economy.activity) })}{' '}
          {life.economy.hardship > 0 &&
            n('folk.hardship', { share: percent(life.economy.hardship) })}{' '}
          {n('folk.fund', { amount: formatAmount(life.economy.fund, 'credits', locale) })}
        </p>
      )}
      {life && life.posts.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">{n('folk.postsTitle')}</h3>
          {life.posts.map((post) => (
            <VillagePost
              key={post.post}
              post={post}
              years={life.years}
              holder={life.notables.find((p) => p.id === post.holder)}
              candidates={
                manages ? life.notables.filter((p) => ageOf(p, life.years) >= life.adultYears) : []
              }
            />
          ))}
        </section>
      )}
      {life && life.notables.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{n('folk.notables')}</h3>
          <ul className="flex flex-col gap-2">
            {life.notables.slice(0, SHOWN).map((notable) => (
              <li key={notable.id}>
                <NotableLine notable={notable} years={life.years} posts={postsOf(notable.id)} />
              </li>
            ))}
          </ul>
          {life.notables.length > SHOWN && (
            <p className="text-xs text-fg-3">
              {n('list.shown', { shown: SHOWN, total: life.notables.length })}
            </p>
          )}
        </section>
      )}
      <CrowdSettings villageId={village.id} />
    </Sheet>
  );
}
