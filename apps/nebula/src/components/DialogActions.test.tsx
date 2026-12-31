import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderNebula } from '~/test/render';
import { DialogActions } from './DialogActions';

it('opens the dialog of one action, and closes it', async () => {
  const dialog = (label: string) => ({
    label,
    dialog: (close: () => void) => <button onClick={close}>{`close ${label}`}</button>,
  });
  renderNebula(<DialogActions actions={[dialog('Edit'), dialog('Disband')]} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
  expect(screen.queryByText('close Disband')).not.toBeInTheDocument();
  await userEvent.click(screen.getByText('close Edit'));
  expect(screen.queryByText('close Edit')).not.toBeInTheDocument();
});
