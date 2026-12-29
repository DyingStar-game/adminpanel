import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScreenDrawer } from './ScreenDrawer';

it('leaves with its button or Escape, but not when a dialog of the screen is open', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const { rerender } = render(
    <ScreenDrawer onClose={onClose}>
      <div role="dialog" />
    </ScreenDrawer>,
  );
  await user.keyboard('{Escape}');
  expect(onClose).not.toHaveBeenCalled();
  rerender(<ScreenDrawer onClose={onClose}>screen</ScreenDrawer>);
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('button', { name: 'Back to the map' }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

it('can take the whole width', async () => {
  render(<ScreenDrawer onClose={vi.fn()}>screen</ScreenDrawer>);
  await userEvent.click(screen.getByRole('button', { name: 'Use the whole width' }));
  expect(screen.getByRole('main')).toHaveClass('left-0');
});
