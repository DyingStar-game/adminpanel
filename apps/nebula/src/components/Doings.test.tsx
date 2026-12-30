import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { Doings } from './Doings';

it('reads the older ones when asked', async () => {
  const { universesimulator } = useInProcessBff();
  const [sale] = universesimulator.data.doings;
  if (!sale) throw new Error('no sale');
  universesimulator.data.doings = Array.from({ length: 31 }, (_, i) => ({
    ...sale,
    id: `s${i}`,
    at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
  }));
  renderNebula(<Doings />, { permissions: ['simulation.view', 'social.moderate'] });
  await userEvent.click(await screen.findByRole('button', { name: /older/i }));
  await expect.poll(() => screen.getAllByRole('listitem').length).toBe(31);
});

it('says so when someone did nothing', async () => {
  useInProcessBff();
  renderNebula(<Doings player={socialIds.moderator} />, {
    permissions: ['simulation.view', 'social.moderate'],
  });
  expect(await screen.findByText('Nothing done.')).toBeInTheDocument();
});
