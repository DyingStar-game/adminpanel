import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTeam } from '~/stores/team';
import { renderNebula } from '~/test/render';
import { useTeamOf } from '~/test/team';
import { TeamFaces } from './TeamFaces';

it('says who is there, follows one of them, or keeps one unseen', async () => {
  useTeamOf();
  renderNebula(<TeamFaces bodies={[]} />);
  await userEvent.click(await screen.findByRole('button', { name: '1 colleague on Nebula' }));
  expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Follow' }));
  expect(useTeam.getState().following).toBe('ada');
  await userEvent.click(screen.getByRole('checkbox', { name: /Stay unseen/ }));
  expect(useTeam.getState().discreet).toBe(true);
});
