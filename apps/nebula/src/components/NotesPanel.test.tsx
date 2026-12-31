import { expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { body } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { useView } from '~/stores/view';
import { NotesPanel } from './NotesPanel';

it('leaves a note where the ground is clicked, then lists it', async () => {
  useInProcessBff();
  renderNebula(<NotesPanel body={body()} />);
  expect(await screen.findByText('No note on this world.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Leave a note' }));
  await userEvent.type(screen.getByRole('textbox'), 'The bridge is out');
  expect(screen.getByRole('button', { name: 'Leave a note' })).toBeDisabled();
  act(() => useView.getState().pointAt([1, 0, 0]));
  await userEvent.click(screen.getByRole('button', { name: 'Leave a note' }));
  await userEvent.click(await screen.findByRole('button', { name: /The bridge is out/ }));
  expect(useView.getState().selection?.kind).toBe('note');
});
