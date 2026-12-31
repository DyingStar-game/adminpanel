import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { missionIds, socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { UnpaidRewards } from './UnpaidRewards';

const unpaid = [
  {
    missionId: missionIds.scenario,
    title: 'The first survey',
    playerId: socialIds.reporter,
    holderType: 'player' as const,
    name: 'ddurieux',
    amount: 250,
    completedAt: null,
  },
];

it('pays again, for who has the right', async () => {
  const { mission } = useInProcessBff();
  renderNebula(<UnpaidRewards unpaid={unpaid} />, { permissions: ['mission.settle'] });
  await userEvent.click(await screen.findByRole('button', { name: 'Pay' }));
  await expect.poll(() => mission.writes).toEqual([`settle ${missionIds.scenario}`]);
});

it('only tells the others', async () => {
  renderNebula(<UnpaidRewards unpaid={unpaid} />);
  expect(await screen.findByText('1 reward not paid')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Pay' })).not.toBeInTheDocument();
});
