import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderNebula } from '~/test/render';
import { InterventionLine } from './InterventionLine';

const entry = {
  id: 1n,
  ts: '2026-12-29T00:00:00.000Z',
  kind: 'mod_kick',
  moderatorId: '0b1d0000-0000-4000-8000-000000000000',
  data: { moderator: 'ana', reason: 'Spam' },
};

it('says what was done, to whom, by whom and why; a new kind by the game’s word', async () => {
  const { unmount } = renderNebula(<InterventionLine entry={entry} on="Camille" />);
  expect(await screen.findByText('Expelled · Camille')).toBeInTheDocument();
  expect(screen.getByText('« Spam »')).toBeInTheDocument();
  expect(screen.getByText(/^ana ·/)).toBeInTheDocument();
  unmount();
  renderNebula(<InterventionLine entry={{ ...entry, kind: 'mod_sing', data: {} }} />);
  expect(await screen.findByText('Sing')).toBeInTheDocument();
});
