import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmButton } from './ConfirmButton';

it('says what it will do before doing it, and does nothing when cancelled', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(
    <ConfirmButton
      label="Cut"
      effect="Deliveries stop."
      confirm="Yes"
      cancel="No"
      pending={false}
      onConfirm={onConfirm}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Cut' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Deliveries stop.');
  await user.click(screen.getByRole('button', { name: 'No' }));
  expect(onConfirm).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Cut' }));
  await user.click(screen.getByRole('button', { name: 'Yes' }));
  expect(onConfirm).toHaveBeenCalledOnce();
});
