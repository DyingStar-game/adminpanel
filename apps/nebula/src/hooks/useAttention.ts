import { useMemo } from 'react';
import { useDiscoveries } from '@/hooks/useDiscoveries';
import { useReports } from '@/hooks/useModeration';
import { useSimulationState } from '@/hooks/useSimulation';
import { buildAttention } from '~/lib/attention';
import type { Network } from '~/lib/marks';
import { useAccess } from './useAccess';

/** What waits for someone, from the services this account may read (`lib/attention.ts`). */
export function useAttention(network: Network | undefined) {
  const access = useAccess();
  const social = access({ service: 'social', permission: 'social.moderate' });
  const persistence = access({ service: 'persistence', permission: 'persistence.read' });
  const simulated = access({ service: 'universesimulator', permission: 'simulation.view' });
  const reports = useReports({ status: 'open' }, 1, social);
  const names = useDiscoveries({ status: 'pending', page: 1 }, persistence);
  const simulation = useSimulationState(simulated);
  const attention = useMemo(
    () =>
      buildAttention({
        reports: reports.data?.total,
        placeNames: names.data?.total,
        network,
        simulation: simulation.data?.state,
      }),
    [reports.data, names.data, network, simulation.data],
  );
  // Troubles, not villages: one short of two things must not count twice.
  return { attention, total: attention.length };
}
