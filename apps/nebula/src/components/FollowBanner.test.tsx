import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTeam } from '~/stores/team';
import { renderNebula } from '~/test/render';
import { useTeamOf } from '~/test/team';
import { FollowBanner } from './FollowBanner';

it('says whose view it is, and lets one stop', async () => {
  useTeamOf();
  useTeam.setState({ following: 'ada' });
  renderNebula(<FollowBanner />);
  expect(await screen.findByText('You see what Ada Lovelace sees')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
  expect(useTeam.getState().following).toBeNull();
});
