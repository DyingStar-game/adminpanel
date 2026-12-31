import { useMemo, useState } from 'react';
import { zDoingKind, type DoingKind } from '@dyingstar-admin/contracts/universesimulator';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { Doings } from './Doings';
import { ListPanel } from './ListPanel';

/** What players do beside their missions: they trade, deliver, break and repair. */
export function DoingsPanel({ world }: { world: World }) {
  const { n } = useNebulaText();
  const [kind, setKind] = useState<DoingKind | 'all'>('all');
  const villages = useMemo(
    () => new Map(world.network?.villages.map((v) => [v.id, v.name])),
    [world.network],
  );
  return (
    <ListPanel title={n('tools.doings')}>
      <OptionSelect<DoingKind | 'all'>
        label={n('doings.kind')}
        value={kind}
        options={[
          { value: 'all', label: n('doings.all') },
          ...zDoingKind.options.map((k) => ({ value: k, label: n(`doings.kinds.${k}`) })),
        ]}
        onChange={setKind}
      />
      <div className="-mr-2 flex min-h-0 flex-col gap-3 overflow-y-auto pr-2">
        <Doings kind={kind === 'all' ? undefined : kind} villages={villages} />
      </div>
    </ListPanel>
  );
}
