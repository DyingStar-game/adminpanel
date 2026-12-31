import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { PlayerSheet } from './PlayerSheet';

const sheet = <PlayerSheet id={socialIds.griefer} name="Zoe" where="Night" />;

it('gives a moderator the whole story, then a sanction', async () => {
  useInProcessBff();
  renderNebula(sheet, { permissions: ['social.moderate'] });
  expect(await screen.findByRole('region', { name: 'griefer42' })).toHaveTextContent('-27');
  expect((await screen.findAllByText(/^Reported for/)).length).toBeGreaterThan(0);
  expect(screen.getByRole('link', { name: 'Its page' })).toHaveAttribute(
    'href',
    expect.stringContaining(`/players/${socialIds.griefer}`),
  );
  // Without the rights to them, there is nothing else to look at.
  expect(screen.queryByRole('button', { name: 'Missions' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Sanction' }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('griefer42');
});

it('goes to their missions and belongings, for who may read them', async () => {
  const { inventory } = useInProcessBff();
  inventory.goods[socialIds.griefer] = {
    stacks: [{ goodType: 'ore.gold', quantity: 40, held: 10, carried: 0, available: 30 }],
    instances: [],
    instancesTotal: 0,
  };
  renderNebula(sheet, { permissions: ['social.moderate', 'mission.read', 'inventory.read'] });
  await userEvent.click(await screen.findByRole('button', { name: 'Missions' }));
  expect(await screen.findByRole('listitem')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Belongings' }));
  expect(await screen.findByText('Ore gold')).toBeInTheDocument();
  expect(screen.getByText('(10 spoken for)')).toBeInTheDocument();
});

it('shows a narrator where the player is, nothing more', async () => {
  useInProcessBff();
  renderNebula(sheet, { permissions: ['persistence.read'] });
  expect(await screen.findByText('Night')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Zoe' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sanction' })).not.toBeInTheDocument();
});

it('opens their purse for who may read it', async () => {
  useInProcessBff();
  renderNebula(sheet, { permissions: ['social.moderate', 'economie.walletRead'] });
  await userEvent.click(await screen.findByRole('button', { name: 'Money' }));
  expect(await screen.findByText('40 credits')).toBeInTheDocument();
});
