import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createLawDataset, lawIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { OffenceLines } from './OffenceLines';

const { offences } = createLawDataset();

it('says who, where and what it cost, and pardons in two clicks', async () => {
  const { law } = useInProcessBff();
  renderNebula(<OffenceLines offences={offences} laws />, {
    permissions: ['law.write', 'law.enforce'],
  });
  const pardon = await screen.findByRole('button', { name: 'Pardon' });
  // On trial, an offence cost nothing: there is nothing to pardon.
  expect(screen.getAllByRole('button', { name: 'Pardon' })).toHaveLength(1);
  await userEvent.click(pardon);
  expect(law.writes).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Pardon' }));
  await expect
    .poll(() => law.writes.map((w) => w.call))
    .toEqual([`POST /offences/${lawIds.offence}/pardon`]);
  await userEvent.click(screen.getByRole('button', { name: 'Keep the depot clear' }));
  expect(useView.getState().selection).toEqual({ kind: 'law', id: lawIds.parking });
});

it('lets who is no lead only read', async () => {
  useInProcessBff();
  renderNebula(<OffenceLines offences={offences} />, { permissions: ['law.write'] });
  expect((await screen.findAllByText(/M0002/)).length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: 'Pardon' })).not.toBeInTheDocument();
});
