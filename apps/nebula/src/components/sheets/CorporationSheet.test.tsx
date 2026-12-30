import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { CorporationSheet } from './CorporationSheet';

it('says who leads it, what it holds, and leads to its power and subsidiaries', async () => {
  useInProcessBff();
  renderNebula(<CorporationSheet id={ids.mining} />, {
    permissions: ['social.moderate', 'economie.walletRead'],
  });
  expect(await screen.findByRole('region', { name: 'Deep Core Mining' })).toHaveTextContent('DCM');
  await userEvent.click(await screen.findByRole('button', { name: 'Money' }));
  expect(await screen.findByText('9,000 credits')).toBeInTheDocument();
  // Its rules are another right.
  expect(screen.queryByRole('button', { name: 'Run it' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Subsidiaries' }));
  await userEvent.click(await screen.findByRole('button', { name: 'DCM Logistics' }));
  expect(useView.getState().selection).toEqual({ kind: 'corporation', id: ids.logistics });
});

it('leads from a subsidiary to its holding', async () => {
  useInProcessBff();
  renderNebula(<CorporationSheet id={ids.logistics} />, { permissions: ['social.moderate'] });
  await userEvent.click(await screen.findByRole('button', { name: 'Deep Core Mining' }));
  expect(useView.getState().selection).toEqual({ kind: 'corporation', id: ids.mining });
});
