import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { BREAKDOWN, happening } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { EventStrip } from './EventStrip';

it('draws the kinds known days ahead, and nothing of the others', async () => {
  const events = [
    happening({ from: 1000, to: 90_000 }),
    happening({ id: 'f', from: 2000, to: 90_000 }),
    happening({ id: 'g', kind: BREAKDOWN }),
  ];
  renderNebula(<EventStrip events={events} now={0} days={3} />);
  expect(await screen.findByRole('img', { name: /Security: at most 2/ })).toBeInTheDocument();
  expect(screen.getAllByRole('img')).toHaveLength(1);
  expect(screen.getByText('in 3 days')).toBeInTheDocument();
});
