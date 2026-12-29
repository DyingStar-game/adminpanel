import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TruckIcon } from 'lucide-react';
import { renderNebula } from '~/test/render';
import { DockIcon } from './DockIcon';

it('is named for everyone, and shows its name under the pointer', async () => {
  renderNebula(
    <DockIcon icon={TruckIcon} label="Transport">
      <button type="button" />
    </DockIcon>,
  );
  await userEvent.hover(await screen.findByRole('button', { name: 'Transport' }));
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Transport');
});
