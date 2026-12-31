import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderNebula } from '~/test/render';
import { PlanRefusal } from './PlanRefusal';

it('says nothing without an error, and that nothing has changed with one', async () => {
  const { unmount } = renderNebula(<PlanRefusal error={null} />);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  unmount();
  renderNebula(<PlanRefusal error={new Error('down')} />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/nothing has changed/);
});
