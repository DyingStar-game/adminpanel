import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { socialIds } from '@dyingstar-admin/testing';
import { apiSend } from '@/lib/api';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { JournalPanel } from './JournalPanel';

it('has what was just done, and only the sections of the account', async () => {
  useInProcessBff();
  await apiSend('POST', '/api/social/reports/actions', {
    body: { ids: [1], action: 'reviewing', note: `About ${socialIds.griefer}` },
  });
  renderNebula(<JournalPanel />, { permissions: ['social.moderate'], view: { desk: 'journal' } });
  expect(await screen.findByText(/handled reports/)).toBeInTheDocument();
  expect(screen.getByText(/About/)).toBeInTheDocument();
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Everything',
    'Players',
  ]);
  await userEvent.click(screen.getByRole('button', { name: 'Close the journal' }));
  expect(useView.getState().desk).toBeNull();
});
