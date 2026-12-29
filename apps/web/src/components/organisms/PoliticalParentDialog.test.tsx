import { expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { PoliticalParentDialog } from './PoliticalParentDialog';

const commune = { id: ids.commune, name: 'Port Gaea', type: 'commune' } as const;
const country = { id: ids.country, name: 'Tarsis Union', type: 'country' } as const;

it('offers every higher level, and attaches after a summary', async () => {
  const user = userEvent.setup();
  const { social } = useInProcessBff();
  const entity = social.data.politics.find((p) => p.id === ids.commune);
  if (entity) entity.parentId = null;
  const onClose = vi.fn();
  renderWithProviders(<PoliticalParentDialog entity={commune} parent={null} onClose={onClose} />);

  await user.click(screen.getByRole('combobox', { name: 'Level' }));
  const levels = await screen.findAllByRole('option');
  expect(levels.map((o) => o.textContent)).toEqual([
    'Agglomeration',
    'Department',
    'Region',
    'Country',
    'Federation',
    'Independent',
  ]);
  await user.click(screen.getByRole('option', { name: 'Country' }));
  await user.type(screen.getByPlaceholderText('Higher level'), 'tarsis');
  await user.click(await screen.findByRole('option', { name: /Tarsis Union/ }));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByText('Port Gaea now belongs to Tarsis Union.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(entity?.parentId).toBe(ids.country);
});

it('changes nothing as long as the parent is the same', () => {
  useInProcessBff();
  renderWithProviders(
    <PoliticalParentDialog entity={commune} parent={country} onClose={vi.fn()} />,
  );
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
});
