import type { VillageLife } from '@dyingstar-admin/contracts/universesimulator';
import type { UniversesimulatorClient } from '../clients/universesimulator';

/** Days of comings and goings kept. */
const DAYS = 30;
/** Notables read at most: enough to choose one; the screen shows fewer. */
const NOTABLES = 200;

type Reads = Pick<
  UniversesimulatorClient,
  'population' | 'populationHistory' | 'populationEconomy' | 'notables' | 'posts'
>;

/** How a village lives, in one answer: five reads of the population engine, asked together. */
export async function villageLife(
  simulation: Reads,
  token: string | undefined,
  village: string,
): Promise<VillageLife> {
  const [engine, history, economies, notables, posts] = await Promise.all([
    simulation.population(token),
    simulation.populationHistory(token, { village, limit: DAYS }),
    simulation.populationEconomy(token, { village }),
    simulation.notables(token, { village, limit: NOTABLES }),
    simulation.posts(token, { village }),
  ]);
  const economy = economies.items.find((e) => e.villageId === village);
  return {
    years: engine.state.years,
    adultYears: engine.defaults.child_years ?? 0,
    posts: posts.items,
    notables: notables.items,
    days: history.items,
    economy: economy
      ? {
          fund: Number(economy.fund),
          activity: economy.activity,
          hardship: economy.hardship,
        }
      : null,
  };
}
