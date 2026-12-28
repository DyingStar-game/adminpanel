import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds, simulationIds } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { HolderField } from './HolderField';

it('searches a corporation by name for who may read social', async () => {
  const bff = useInProcessBff();
  const onChange = vi.fn();
  renderWithProviders(<HolderField id="h" type="corporation" value="" onChange={onChange} />);
  const name = bff.social.data.corporations.find((c) => c.id === organisationIds.logistics)?.name;
  await userEvent.click(await screen.findByText(name ?? ''));
  expect(onChange).toHaveBeenCalledWith(organisationIds.logistics);
});

it('takes an id from a narrator', async () => {
  useInProcessBff();
  const onChange = vi.fn();
  renderWithProviders(
    <PermissionsContext.Provider value={['law.write']}>
      <HolderField id="h" type="player" value="" onChange={onChange} />
    </PermissionsContext.Provider>,
  );
  await userEvent.type(screen.getByRole('textbox', { name: 'Person (player or NPC)' }), 'a');
  expect(onChange).toHaveBeenCalledWith('a');
});

it('chooses a power among those that govern', async () => {
  useInProcessBff();
  const onChange = vi.fn();
  renderWithProviders(<HolderField id="h" type="power" value="" onChange={onChange} />);
  await userEvent.click(await screen.findByRole('combobox', { name: 'Citizens of a power' }));
  await userEvent.click(await screen.findByRole('option', { name: 'ARES (federation)' }));
  expect(onChange).toHaveBeenCalledWith(simulationIds.ares);
});
