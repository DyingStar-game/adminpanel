import { expect, it } from 'vitest';
import { crowdQuery } from './useVillageCrowd';

it('is read again with the rest of the simulation once something is saved', () => {
  expect(crowdQuery('v').queryKey).toEqual(['simulation', 'crowd', 'v']);
});
