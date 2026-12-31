import { expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { apiSend } from '@/lib/api';
import { body } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { NoteSheet } from './NoteSheet';

it('says the note and takes it away', async () => {
  useInProcessBff();
  const of = body();
  await apiSend('POST', '/api/team/notes', {
    body: { bodyId: of.id, lat: 1, lon: 2, text: 'The bridge is out' },
  });
  renderNebula(<NoteSheet id="1" body={of} />, { permissions: ['persistence.delete'] });
  expect(await screen.findByText('The bridge is out')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Take it away' }));
  await userEvent.click(screen.getByRole('button', { name: 'Take it away' }));
  await waitFor(() => expect(screen.queryByText('The bridge is out')).not.toBeInTheDocument());
});
