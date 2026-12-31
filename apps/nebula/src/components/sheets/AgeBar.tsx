import { formatQuantity } from '@/lib/simulation';
import { useNebulaText } from '~/i18n';

/** One hue, from the youngest to the eldest. */
const AGES = [
  ['children', 'bg-link/35'],
  ['adults', 'bg-link/65'],
  ['elders', 'bg-link'],
] as const;

interface AgeBarProps {
  ages: Record<(typeof AGES)[number][0], number>;
}

/** How old a village is: its children, its adults and its elders, side by side. */
export function AgeBar({ ages }: AgeBarProps) {
  const { n, locale } = useNebulaText();
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{n('folk.ages')}</h3>
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded">
        {AGES.map(([age, tone]) => (
          <span key={age} className={tone} style={{ flexGrow: ages[age] }} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-2">
        {AGES.map(([age, tone]) => (
          <li key={age} className="flex items-center gap-1.5">
            <span aria-hidden className={`size-2 rounded-xs ${tone}`} />
            {n(`folk.${age}`)}
            <span className="tabular-nums">{formatQuantity(ages[age], locale)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
