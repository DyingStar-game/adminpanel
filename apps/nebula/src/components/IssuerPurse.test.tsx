import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Issuer } from '@dyingstar-admin/contracts/universesimulator';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { server } from '@/test/server';
import { renderNebula } from '~/test/render';
import { IssuerPurse } from './IssuerPurse';

const VILLAGE: Issuer = {
  id: ids.communeM0002,
  name: 'M0002',
  type: 'politics',
  nature: 'village',
};
const ARES: Issuer = { id: ids.ares, name: 'ARES', type: 'politics', nature: 'power' };

/** The purses of the world, where money sent is money the power no longer has. */
function world(treasury: number) {
  const sent: { amount: number; requestId: string }[] = [];
  const purse = () => {
    const balance = sent.reduce((sum, s) => sum + s.amount, 0);
    return { balance, funder: { id: ids.ares, name: 'ARES', balance: treasury - balance } };
  };
  server.use(
    http.get('*/api/events/missions/issuers/:id', () => HttpResponse.json(purse())),
    http.post('*/api/events/missions/issuers/:id/funds', async ({ request }) => {
      sent.push((await request.json()) as (typeof sent)[number]);
      return HttpResponse.json(purse(), { status: 201 });
    }),
  );
  return sent;
}

it('has the power send what lacks, no more, after saying what it does', async () => {
  const sent = world(1000);
  renderNebula(<IssuerPurse issuer={VILLAGE} price={300} />);
  await userEvent.click(await screen.findByRole('button', { name: /Have ARES send .*300/ }));
  expect(sent).toEqual([]);
  expect(screen.getByText(/to M0002 and keeps .*700.* No money is created/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Yes, send it' }));
  await waitFor(() => expect(screen.queryByText(/missing/)).not.toBeInTheDocument());
  expect(sent).toEqual([{ amount: 300, requestId: expect.any(String) as string }]);
});

it('offers nothing its power cannot give', async () => {
  world(100);
  renderNebula(<IssuerPurse issuer={VILLAGE} price={300} />);
  expect(await screen.findByText(/ARES has not enough to help/)).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('only says what a power has: nobody funds it', async () => {
  useInProcessBff();
  renderNebula(<IssuerPurse issuer={ARES} price={300} />);
  expect(await screen.findByText(/ARES has .*1,000,000/)).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
