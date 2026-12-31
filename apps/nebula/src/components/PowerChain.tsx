import { useTranslation } from 'react-i18next';
import type { Power } from '~/lib/powers';
import { useView } from '~/stores/view';

/** Who is above whom, each one a step to climb: commune, region, country, federation. */
export function PowerChain({ chain, label }: { chain: readonly Power[]; label: string }) {
  const { t } = useTranslation();
  const goTo = useView((s) => s.goTo);
  if (chain.length === 0) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-sm font-medium">{label}</h3>
      <ol className="flex flex-col">
        {chain.map((power) => (
          <li key={power.id}>
            <button
              type="button"
              onClick={() => goTo({ kind: 'power', id: power.id }, 'territory')}
              className="flex w-full items-baseline justify-between gap-3 rounded-md py-1 text-left text-sm hover:text-link"
            >
              <span className="truncate">{power.name}</span>
              <span className="shrink-0 text-xs text-fg-3">
                {t(`moderation.player.political.${power.level}`)}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
