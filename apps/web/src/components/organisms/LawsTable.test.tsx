import { expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createLawDataset, lawIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawsTable } from './LawsTable';

it('lists laws with their state, power and places, and opens one', async () => {
  useInProcessBff();
  const onOpen = vi.fn();
  renderWithProviders(
    <LawsTable
      laws={createLawDataset().laws.slice(0, 2)}
      onOpen={onOpen}
      current={lawIds.damage}
    />,
  );
  const table = screen.getByRole('table', { name: 'Laws' });
  expect(await within(table).findByText('Only in M0002')).toBeInTheDocument();
  expect(await within(table).findAllByText('ARES (federation)')).toHaveLength(2);
  expect(within(table).getByText('Leaving a vehicle')).toBeInTheDocument();
  expect(within(table).getByText('In force')).toBeInTheDocument();
  expect(within(table).getByRole('row', { selected: true })).toHaveTextContent('On trial');
  await userEvent.click(within(table).getByText('Keep the depot clear'));
  expect(onOpen).toHaveBeenCalledWith(lawIds.parking);
});
