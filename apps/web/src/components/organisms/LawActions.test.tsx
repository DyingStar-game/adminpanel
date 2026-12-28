import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createLawDataset, lawIds } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawActions } from './LawActions';

const renderActions = (id: string, permissions = ['law.write', 'law.enforce']) => {
  const law = createLawDataset().laws.find((l) => l.id === id);
  if (!law) throw new Error(`No fixture law ${id}`);
  const onOpen = vi.fn();
  renderWithProviders(
    <PermissionsContext.Provider value={permissions}>
      <LawActions law={law} onEdit={vi.fn()} onCopy={vi.fn()} onOpen={onOpen} />
    </PermissionsContext.Provider>,
  );
  return onOpen;
};
const names = () => screen.getAllByRole('button').map((b) => b.textContent);

describe('LawActions (ADR 0034)', () => {
  it('puts a law on trial in force after confirmation, and opens its new version', async () => {
    const bff = useInProcessBff();
    const onOpen = renderActions(lawIds.damage);
    expect(names()).toEqual(['Copy', 'Export', 'Amend', 'Put in force', 'Repeal']);
    await userEvent.click(screen.getByRole('button', { name: 'Put in force' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Put this law in force?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Put in force' }));
    await vi.waitFor(() => expect(onOpen).toHaveBeenCalled());
    expect(bff.law.writes).toEqual([
      { call: `PATCH /laws/${lawIds.damage}`, body: { enforced: true } },
    ]);
  });

  it('repeals a law in force', async () => {
    const bff = useInProcessBff();
    renderActions(lawIds.parking);
    expect(names()).toEqual(['Copy', 'Export', 'Amend', 'Back on trial', 'Repeal']);
    await userEvent.click(screen.getByRole('button', { name: 'Repeal' }));
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Repeal' }),
    );
    await vi.waitFor(() =>
      expect(bff.law.writes).toEqual([{ call: `POST /laws/${lawIds.parking}/repeal` }]),
    );
  });

  it('leaves a narrator the laws on trial, and only a copy of the others', () => {
    useInProcessBff();
    renderActions(lawIds.damage, ['law.write']);
    expect(names()).toEqual(['Copy', 'Export', 'Amend', 'Repeal']);
  });

  it('only copies a law in force for a narrator, or an old version', () => {
    useInProcessBff();
    renderActions(lawIds.parking, ['law.write']);
    renderActions(lawIds.parkingBefore);
    expect(names()).toEqual(['Copy', 'Export', 'Copy', 'Export']);
  });
});
