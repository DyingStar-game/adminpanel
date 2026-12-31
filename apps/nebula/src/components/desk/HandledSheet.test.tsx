import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderNebula } from '~/test/render';
import { HandledSheet } from './HandledSheet';

it('leads to the next, or says that nothing waits', async () => {
  const open = vi.fn();
  const { unmount } = renderNebula(<HandledSheet kind="Reports" next={{ name: 'Bob', open }} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Next one' }));
  expect(open).toHaveBeenCalledOnce();
  unmount();
  renderNebula(<HandledSheet kind="Reports" next={null} />);
  expect(await screen.findByText(/All is well/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Next one' })).not.toBeInTheDocument();
});
