import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { JournalEntry } from '@dyingstar-admin/schemas';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { JournalLine } from './JournalLine';

const entry: JournalEntry = {
  id: '1',
  at: '2026-12-30T10:00:00.000Z',
  section: 'npc',
  user: 'ana',
  action: 'POST /npcs/:id/quiet',
  target: 'n1',
  name: null,
  reason: 'Insults',
  status: 200,
  count: 1,
};

it('says who, what and why, and opens what it was done to', async () => {
  renderNebula(<JournalLine entry={entry} />);
  await userEvent.click(await screen.findByRole('button', { name: 'ana silenced an NPC' }));
  expect(screen.getByText('« Insults »')).toBeInTheDocument();
  expect(useView.getState().selection).toEqual({ kind: 'npc', id: 'n1' });
});

it('counts what was done several times, and says what was refused', async () => {
  renderNebula(<JournalLine entry={{ ...entry, count: 12, status: 403, user: null }} />);
  expect(await screen.findByText('×12')).toBeInTheDocument();
  expect(screen.getByText(/refused/)).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
