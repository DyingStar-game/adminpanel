import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds, simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { LawSheet } from './LawSheet';

it('says a law in sentences, and what it has done', async () => {
  useInProcessBff();
  renderNebula(<LawSheet id={lawIds.parking} />, { permissions: ['law.write'] });
  expect(await screen.findByText('No vehicle left in the depot.')).toBeInTheDocument();
  const figures = screen.getAllByRole('definition').map((d) => d.textContent);
  expect(figures.slice(0, 2)).toEqual(['10', '700']);
  expect(await screen.findByText('Last offences')).toBeInTheDocument();
  // A law in force is for the leads.
  expect(screen.queryByRole('button', { name: 'Repeal' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^ARES/ }));
  expect(useView.getState().selection).toEqual({ kind: 'power', id: simulationIds.ares });
});

it('leads from an old version to the next', async () => {
  useInProcessBff();
  renderNebula(<LawSheet id={lawIds.parkingBefore} />, { permissions: ['law.write'] });
  await userEvent.click(await screen.findByRole('button', { name: /Open the next version/ }));
  expect(useView.getState().selection).toEqual({ kind: 'law', id: lawIds.parking });
});
