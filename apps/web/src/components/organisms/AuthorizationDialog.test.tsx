import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds, socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { AuthorizationDialog } from './AuthorizationDialog';

it('gives an authorization to a player, in two steps', async () => {
  const bff = useInProcessBff();
  const onClose = vi.fn();
  renderWithProviders(<AuthorizationDialog authorityId={simulationIds.ares} onClose={onClose} />);
  const next = screen.getByRole('button', { name: 'Continue' });
  await userEvent.type(screen.getByLabelText('Authorization'), 'depot-parking');
  expect(next).toBeDisabled();
  const name = bff.social.data.players.find((p) => p.playerId === socialIds.griefer)?.displayName;
  await userEvent.click(await screen.findByText(name ?? ''));
  await vi.waitFor(() => expect(next).toBeEnabled());
  await userEvent.click(next);
  expect(screen.getByRole('alert')).toHaveTextContent(
    'ARES (federation) gives the authorization “depot-parking”',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(bff.law.writes).toEqual([
    {
      call: 'POST /authorizations',
      body: {
        authorityId: simulationIds.ares,
        code: 'depot-parking',
        holderType: 'player',
        holderId: socialIds.griefer,
        holderName: null,
        note: '',
        endsAt: null,
      },
    },
  ]);
});

it('authorises whoever holds an office, by its name', async () => {
  const bff = useInProcessBff();
  const onClose = vi.fn();
  renderWithProviders(<AuthorizationDialog authorityId={simulationIds.ares} onClose={onClose} />);
  await userEvent.type(screen.getByLabelText('Authorization'), 'depot-parking');
  await userEvent.click(screen.getByRole('combobox', { name: 'Holder' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Holders of an office' }));
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Office'), 'Greffier');
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Holders of an office: Greffier');
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(bff.law.writes[0]?.body).toMatchObject({
    holderType: 'office',
    holderId: null,
    holderName: 'Greffier',
  });
});
