import type { VillageCrowd } from '@dyingstar-admin/contracts/universesimulator';
import type { UniversesimulatorClient } from '../clients/universesimulator';

/** As the game draws them when the service names no budget (`CrowdSnapshot.DEFAULT_DRAW_CAP`). */
const DRAW_CAP = 300;

type Reads = Pick<UniversesimulatorClient, 'villageFacts'>;

/** The crowd of a village as the game makes it of the simulator's figures (`CrowdSnapshot`). */
export async function villageCrowd(
  simulation: Reads,
  token: string | undefined,
  village: string,
): Promise<VillageCrowd> {
  const facts = await simulation.villageFacts(token, village);
  const { refugee = 0, worker = 0, foreman = 0 } = facts.statuses;
  const cap = facts.drawCap > 0 ? facts.drawCap : DRAW_CAP;
  return {
    seed: facts.identitySeed,
    size: facts.crowd,
    inhabitants: facts.total,
    shown: Math.min(facts.crowd, cap),
    curfew: facts.curfewHour,
    settled: Math.round((worker + foreman) * 10_000) / 10_000,
    shift: facts.hourShift,
    settings: {
      crowd_curfew_hour: facts.curfewHour,
      status_refugee_share: refugee,
      status_worker_share: worker,
      status_foreman_share: foreman,
      crowd_draw_cap: facts.drawCap,
      crowd_transfer_days: facts.transferDays,
    },
  };
}
