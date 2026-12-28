import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds, socialIds } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawOffences } from './LawOffences';

const renderOffences = (permissions: string[], onOpenPlayer = vi.fn(), onOpenLaw = vi.fn()) =>
  renderWithProviders(
    <PermissionsContext.Provider value={permissions}>
      <LawOffences
        filter={{}}
        page={1}
        onPageChange={vi.fn()}
        onOpenPlayer={onOpenPlayer}
        onOpenLaw={onOpenLaw}
      />
    </PermissionsContext.Provider>,
  );

describe('LawOffences (ADR 0034)', () => {
  it('shows who did what and what it cost, and pardons it', async () => {
    const bff = useInProcessBff();
    const name = bff.social.data.players.find((p) => p.playerId === socialIds.griefer)?.displayName;
    const onOpenPlayer = vi.fn();
    renderOffences(['law.write', 'law.enforce', 'social.moderate'], onOpenPlayer);
    const settled = (await screen.findByText('Paid')).closest('tr') as HTMLElement;
    expect(settled).toHaveTextContent('Fine of 200 credits, 150 taken');
    expect(settled).toHaveTextContent('2 standing points lost in transport');
    expect(settled).toHaveTextContent('Vehicle type: Truck');
    await userEvent.click(await within(settled).findByRole('button', { name }));
    expect(onOpenPlayer).toHaveBeenCalledWith(socialIds.griefer);

    // A time of day reads as one, and what was not there is not listed.
    expect(settled).toHaveTextContent(/Local hour[^·]*: 1 h 55/);
    expect(settled).not.toHaveTextContent('Storm alarm');

    // What a law on trial saw took nothing: nothing to pardon.
    const pardon = screen.getAllByRole('button', { name: 'Pardon' });
    expect(pardon).toHaveLength(1);
    await userEvent.click(pardon[0] as HTMLElement);
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Pardon' }),
    );
    expect(await screen.findByText('Pardoned')).toBeInTheDocument();
    expect(bff.law.writes).toEqual([{ call: `POST /offences/${lawIds.offence}/pardon` }]);
  });

  it('lets a narrator read them only, without names from social', async () => {
    const bff = useInProcessBff();
    const onOpenLaw = vi.fn();
    renderOffences(['law.write'], vi.fn(), onOpenLaw);
    await userEvent.click(await screen.findByRole('button', { name: 'Keep the depot clear' }));
    expect(onOpenLaw).toHaveBeenCalledWith(lawIds.parking);
    expect(screen.queryByRole('button', { name: 'Pardon' })).toBeNull();
    expect(bff.social.tokens).toEqual([]);
  });
});
