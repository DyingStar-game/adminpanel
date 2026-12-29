import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { mark } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { PlayerSheet } from './PlayerSheet';

const player = mark({ id: 'p', kind: 'player', name: 'Zoe' });

it('leads a moderator to the record and to a sanction', async () => {
  useInProcessBff();
  renderNebula(<PlayerSheet mark={player} where="Night" />, { permissions: ['social.moderate'] });
  expect(await screen.findByRole('link', { name: 'Its page' })).toHaveAttribute(
    'href',
    expect.stringContaining('/players/p'),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Sanction' }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('Zoe');
});

it('shows a narrator where the player is, nothing more', async () => {
  useInProcessBff();
  renderNebula(<PlayerSheet mark={player} where="Night" />, { permissions: ['persistence.read'] });
  expect(await screen.findByText('Night')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sanction' })).not.toBeInTheDocument();
});
