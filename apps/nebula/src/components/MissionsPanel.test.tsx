import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { MissionsPanel } from './MissionsPanel';

it('sums the missions up over the period asked', async () => {
  const { mission } = useInProcessBff();
  const now = Date.now();
  mission.data.missions.forEach((m, i) => {
    m.createdAt = new Date(now - i * 60_000).toISOString();
  });
  renderNebula(<MissionsPanel />);
  expect(await screen.findByText(/^6 missions: 1 done/)).toHaveTextContent('250 credits earned');
  expect(screen.getByText('Everyone was paid.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '30 days' }));
  expect(screen.getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'true');
});
