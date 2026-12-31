import { beforeEach, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { mark } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { MissionEditor } from './MissionEditor';

beforeEach(() => useInProcessBff());

const show = () => {
  const onSend = vi.fn();
  renderNebula(
    <MissionEditor
      villages={[mark({ id: 'v', name: 'M0001', kind: 'village' })]}
      pending={false}
      onSend={onSend}
      onClose={() => {}}
    />,
  );
  return onSend;
};
const type = (name: string, text: string) =>
  userEvent.type(screen.getByRole('textbox', { name }), text);

it('offers a mission once it is told in both languages and leads somewhere', async () => {
  const onSend = show();
  await userEvent.type(await screen.findByRole('combobox', { name: 'Village to go to' }), 'm0001');
  await type('Title (French)', 'Le puits');
  await type('What it tells the players (French)', 'Allez voir.');
  await type('Title (English)', 'The well');
  expect(screen.queryByRole('button', { name: 'Offer it' })).not.toBeInTheDocument();
  await type('What it tells the players (English)', 'Go and see.');
  await type('Credits', '50');
  await userEvent.click(await screen.findByRole('button', { name: 'Offer it' }));
  expect(screen.getByText(/ARES puts 50 credits aside/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Yes, offer it' }));
  expect(onSend).toHaveBeenCalledWith({
    issuerId: ids.ares,
    steps: [{ kind: 'visit', villageId: 'v' }],
    title: { fr: 'Le puits', en: 'The well' },
    text: { fr: 'Allez voir.', en: 'Go and see.' },
    players: 1,
    hours: 72,
    credits: 50,
  });
});

it('has who offers it pay, with money of their power when they lack some', async () => {
  show();
  const issuer = await screen.findByRole('combobox', { name: 'Who offers it' });
  await waitFor(() => expect(issuer).toHaveValue('ARES'));
  await userEvent.clear(issuer);
  await userEvent.type(issuer, 'M0002');
  await type('Credits', '50');
  expect(await screen.findByText(/M0002 has .*0.*50 .*missing/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Have ARES send/ }));
  expect(screen.getByText(/to M0002 and keeps .*999,950/)).toBeInTheDocument();
});
