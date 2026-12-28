import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { createLawDataset, lawIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawFigures } from './LawFigures';

it('counts the offences by what became of them', () => {
  useInProcessBff();
  renderWithProviders(
    <LawFigures figures={createLawDataset().figures[lawIds.parkingLine] ?? []} />,
  );
  expect(screen.getByRole('row', { name: 'Paid 4 3 800 700' })).toBeInTheDocument();
  expect(screen.getByRole('row', { name: 'Put right in time 6 5 0 0' })).toBeInTheDocument();
});
