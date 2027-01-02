import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Network } from '~/lib/marks';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { RouteGoods } from './RouteGoods';

const leg = {
  legId: 'l1',
  orderId: 'o1',
  kind: 'transport',
  resourceId: 'iron',
  fromVillageId: 'a',
  toVillageId: 'b',
  quantity: 40,
  status: 'published',
} as Network['activeLegs'][number];

it('lists what goes along a route, and opens its order', async () => {
  renderNebula(<RouteGoods legs={[leg]} name={(id) => id.toUpperCase()} />);
  await userEvent.click(await screen.findByRole('button', { name: /40.*A → B/s }));
  expect(useView.getState().selection).toEqual({ kind: 'order', id: 'o1' });
});
