import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createSocialDataset, socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { MessagePlayer } from './MessagePlayer';

const say = async (id: string) => {
  renderNebula(<MessagePlayer id={id} name="Zoe" onDone={vi.fn()} />);
  expect(await screen.findByRole('button', { name: 'Send' })).toBeDisabled();
  await userEvent.type(screen.getByRole('textbox'), 'Please move your truck');
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
};

it('is shown to a player in game', async () => {
  const { social } = useInProcessBff();
  const { presence } = createSocialDataset();
  const online = Object.keys(presence).find((id) => presence[id] !== 'offline') ?? '';
  await say(online);
  expect(await screen.findByText('Zoe has it on screen.')).toBeInTheDocument();
  expect(social.writes.at(-1)).toMatchObject({ body: { body: 'Please move your truck' } });
});

it('says when they are gone', async () => {
  useInProcessBff();
  const { presence, players } = createSocialDataset();
  const away = players.find((p) => (presence[p.playerId] ?? 'offline') === 'offline');
  await say(away?.playerId ?? socialIds.griefer);
  expect(await screen.findByRole('alert')).toHaveTextContent(/no longer in game/);
});
