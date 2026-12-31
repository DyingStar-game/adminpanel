import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { ListPanel } from './ListPanel';

it('gives the place back to the subject’s list', async () => {
  renderNebula(<ListPanel title="Things">one</ListPanel>, { view: { desk: 'journal' } });
  expect(await screen.findByRole('region', { name: 'Things' })).toHaveTextContent('one');
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(useView.getState().desk).toBeNull();
});
