import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { marketIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { MarketPanel } from './MarketPanel';

it('has what is offered and asked, and frees a trade that jammed', async () => {
  const { market } = useInProcessBff();
  renderNebula(<MarketPanel />, { permissions: ['market.read', 'market.settle'] });
  expect(await screen.findByText(/150 kg offered, from 11/)).toHaveTextContent(
    '30 kg asked, up to 9',
  );
  expect(screen.getByText('1 trade is stuck')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await expect.poll(() => screen.queryByText('1 trade is stuck')).toBeNull();
  expect(market.writes).toEqual([`settle ${marketIds.stuck}`]);
});
