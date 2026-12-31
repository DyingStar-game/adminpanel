import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { Hierarchy, type Power } from '~/lib/powers';
import { network, village } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { PowerSheet } from './PowerSheet';

const country: Power = { id: ids.country, name: 'Tarsis Union', level: 'country', parentId: null };
const commune: Power = {
  id: ids.commune,
  name: 'Port Gaea',
  level: 'commune',
  parentId: ids.country,
};
const held = world({
  hierarchy: new Hierarchy([country, commune]),
  communes: new Map([['v', ids.commune]]),
  network: network({ villages: [village('v', [], 250)] }),
});

it('says who leads it and what it holds, and goes down to a commune', async () => {
  useInProcessBff();
  renderNebula(<PowerSheet power={country} world={held} />, {
    permissions: ['social.moderate', 'social.politicsWrite', 'law.write'],
  });
  expect(await screen.findByText(/^Led by .+ \(Head of State\)/)).toBeInTheDocument();
  const figures = screen.getAllByRole('definition').map((d) => d.textContent);
  expect(figures).toEqual(['1', '250', '1']);
  await userEvent.click(screen.getByRole('button', { name: 'Port Gaea' }));
  expect(useView.getState().selection).toEqual({ kind: 'power', id: ids.commune });
});

it('can be attached to a higher power by who may manage politics', async () => {
  useInProcessBff();
  renderNebula(<PowerSheet power={commune} world={held} />, {
    permissions: ['social.moderate', 'social.politicsWrite'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Run it' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Attach' }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('Port Gaea');
});

it('shows a narrator who is above, and changes nothing', async () => {
  useInProcessBff();
  renderNebula(<PowerSheet power={commune} world={held} />, { permissions: ['law.write'] });
  expect(await screen.findByText('Belongs to Tarsis Union.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Run it' })).not.toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Its laws' }));
  expect(useView.getState()).toMatchObject({ desk: 'laws', lawsOf: ids.commune });
});

it('shows its treasury and taxes to who may read them', async () => {
  useInProcessBff();
  renderNebula(<PowerSheet power={commune} world={held} />, {
    permissions: ['social.moderate', 'economie.politicsRead'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Its money' }));
  expect(await screen.findByText('300 credits')).toBeInTheDocument();
  expect(await screen.findByText('5%')).toBeInTheDocument();
});
