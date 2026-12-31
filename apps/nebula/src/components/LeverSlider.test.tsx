import { expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderNebula } from '~/test/render';
import { LeverSlider } from './LeverSlider';

it('moves a value, and goes back to today’s in a click', async () => {
  const onChange = vi.fn();
  renderNebula(
    <LeverSlider
      label="Pay"
      value={80}
      today={60}
      max={50}
      step={5}
      format={(v) => `${v} cr`}
      onChange={onChange}
    />,
  );
  const slider = await screen.findByRole('slider', { name: 'Pay' });
  // Today's value is always within reach.
  expect(slider).toHaveAttribute('max', '60');
  fireEvent.change(slider, { target: { value: '30' } });
  expect(onChange).toHaveBeenLastCalledWith(30);
  await userEvent.click(screen.getByRole('button', { name: 'back to 60 cr' }));
  expect(onChange).toHaveBeenLastCalledWith(60);
});
