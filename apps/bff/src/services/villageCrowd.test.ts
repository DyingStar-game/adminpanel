import { expect, it } from 'vitest';
import { villageCrowd } from './villageCrowd';

it('makes of the simulator’s figures the crowd the game makes of them', async () => {
  const simulation = {
    villageFacts: () =>
      Promise.resolve({
        identitySeed: 'a:b',
        crowd: 500,
        total: 900,
        drawCap: 0,
        statuses: { refugee: 0.05, worker: 0.03, foreman: 0.03 },
        curfewHour: 22,
        hourShift: 0,
        transferDays: 30,
      }),
  };
  const crowd = await villageCrowd(simulation as never, undefined, 'v');
  expect(crowd).toMatchObject({ seed: 'a:b', size: 500, shown: 300, settled: 0.06, curfew: 22 });
});
