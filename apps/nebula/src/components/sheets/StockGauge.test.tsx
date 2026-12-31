import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { stock } from '~/test/fixtures';
import { StockGauge } from './StockGauge';

it('tells how a stock stands against its thresholds', async () => {
  const onAdjust = vi.fn();
  render(<StockGauge stock={stock({ available: 20 })} name="Ore" unit="kg" onAdjust={onAdjust} />);
  expect(screen.getByRole('meter', { name: 'Ore: Running low' })).toHaveAttribute(
    'aria-valuenow',
    '20',
  );
  expect(screen.getByText(/orders under 50, up to 200/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Adjust' }));
  expect(onAdjust).toHaveBeenCalled();
});

it('raises no alarm for what the village never asked for', () => {
  render(
    <StockGauge
      stock={stock({ available: 0, minThreshold: null, targetLevel: null })}
      name="Gold"
      unit="kg"
    />,
  );
  expect(screen.getByText('Not asked for here')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Adjust' })).not.toBeInTheDocument();
});
