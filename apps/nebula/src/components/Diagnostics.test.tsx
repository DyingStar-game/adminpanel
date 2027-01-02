import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tileRefused } from '~/lib/diagnostics';
import { body } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { Diagnostics } from './Diagnostics';

it('says what is not published and what failed to load', async () => {
  tileRefused('sandbox/1', 502);
  renderNebula(<Diagnostics body={body()} roads={false} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Diagnostics' }));
  expect(screen.getByText(/roads of the game are not known/)).toBeVisible();
  expect(screen.getByText('terrain/sandbox/1 (502)')).toBeVisible();
});
