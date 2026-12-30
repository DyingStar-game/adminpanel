import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderNebula } from '~/test/render';
import type { PlayerRecord } from '~/lib/story';
import { PlayerStory } from './PlayerStory';

const record = (activity: number) =>
  ({
    sanctions: [],
    reports: [],
    reputationEvents: [
      { id: 1, createdAt: '2026-12-02T00:00:00.000Z', delta: 5, balance: 12, reason: 'Helpful' },
    ],
    activity: Array.from({ length: activity }, (_, id) => ({
      id,
      type: 'cave_found',
      createdAt: '2026-12-01T00:00:00.000Z',
    })),
  }) as unknown as PlayerRecord;

it('says what counts, and keeps the rest for who asks', async () => {
  renderNebula(<PlayerStory record={record(20)} />);
  expect(await screen.findByText('Reputation +5, now 12')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(8);
  await userEvent.click(screen.getByRole('button', { name: 'Older' }));
  expect(screen.getAllByRole('listitem')).toHaveLength(21);
});
