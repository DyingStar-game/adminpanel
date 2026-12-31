import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { ListPanel } from './ListPanel';
import { UnpaidTaxes } from './UnpaidTaxes';

/** The taxes of everywhere that nobody has paid yet. */
export function UnpaidPanel({ world }: { world: World }) {
  const { n } = useNebulaText();
  return (
    <ListPanel title={n('tools.unpaid')}>
      <p className="text-sm text-fg-2">{n('taxDebts.about')}</p>
      <div className="-mr-2 flex min-h-0 flex-col gap-3 overflow-y-auto pr-2">
        <UnpaidTaxes world={world} />
      </div>
    </ListPanel>
  );
}
