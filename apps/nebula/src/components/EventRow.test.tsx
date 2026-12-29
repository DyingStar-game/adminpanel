import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { happening } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { EventRow } from './EventRow';

const HOUR = 3600;

it('says what and in how long, the village only when one may go to it', async () => {
  const onPick = vi.fn();
  renderNebula(<EventRow event={happening({ from: 3 * HOUR })} now={0} onPick={onPick} />);
  await userEvent.click(await screen.findByRole('button', { name: /M0001.*Inspection.*in 3 h/ }));
  expect(onPick).toHaveBeenCalled();
});

it.each([
  [happening({ from: 0, to: 5 * HOUR }), /Inspection.*4 h left/],
  [happening({ kind: 'convoy', from: 0, to: 2 * HOUR }), /Refugees.*there now/],
  [happening({ kind: 'wall', from: HOUR + 600 }), /Dust wall.*in 10 min/],
  [
    happening({ kind: 'breakdown', from: -71 * HOUR, machine: { en: 'lift', fr: 'ascenseur' } }),
    /Broken: lift.*for 3 d/,
  ],
])('tells %#', async (event, said) => {
  const { container } = renderNebula(<EventRow event={event} now={HOUR} />);
  await vi.waitFor(() => expect(container).toHaveTextContent(said));
  expect(container).not.toHaveTextContent('M0001');
});
