import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds, simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { LawsPanel } from './LawsPanel';

it('lists the laws, says which need a look, and opens one', async () => {
  useInProcessBff();
  renderNebula(<LawsPanel />, { permissions: ['law.write'] });
  expect(await screen.findByRole('button', { name: /Keep the depot clear/ })).toBeInTheDocument();
  expect(await screen.findByText('to check')).toBeInTheDocument();
  // The version it replaced is over: it is asked for.
  await userEvent.click(screen.getByRole('button', { name: 'Over' }));
  expect(screen.queryByText('to check')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Standing' }));
  await userEvent.click(screen.getByRole('button', { name: /Keep the depot clear/ }));
  expect(useView.getState().selection).toEqual({ kind: 'law', id: lawIds.parking });
});

it('keeps to the laws of one power', async () => {
  useInProcessBff();
  renderNebula(<LawsPanel />, {
    permissions: ['law.write'],
    view: { lawsOf: lawIds.commune },
  });
  expect(await screen.findByText('No such law.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('combobox'));
  await userEvent.click(await screen.findByRole('option', { name: /^ARES/ }));
  expect(useView.getState().lawsOf).toBe(simulationIds.ares);
  expect(await screen.findByText('Keep the depot clear')).toBeInTheDocument();
});
