import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { ForbiddenWords } from './ForbiddenWords';

it('tries a sentence, forbids a word, allows it again', async () => {
  useInProcessBff();
  renderNebula(<ForbiddenWords />, { permissions: ['npc.view', 'npc.manage'] });
  const field = await screen.findByRole('textbox');
  await userEvent.type(field, 'vieille crapule');
  await userEvent.click(screen.getByRole('button', { name: 'Would it pass?' }));
  expect(await screen.findByText('No NPC may say it.')).toBeInTheDocument();
  await userEvent.clear(field);
  await userEvent.type(field, 'zut');
  await userEvent.click(screen.getByRole('button', { name: 'Forbid' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Allow "zut" again' }));
  await expect.poll(() => screen.queryByRole('button', { name: 'Allow "zut" again' })).toBeNull();
});

it('is only read by a moderator', async () => {
  useInProcessBff();
  renderNebula(<ForbiddenWords />, { permissions: ['npc.view'] });
  expect(await screen.findByText('crapule')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Forbid' })).not.toBeInTheDocument();
});
