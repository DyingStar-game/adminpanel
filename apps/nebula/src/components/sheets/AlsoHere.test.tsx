import { expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderNebula } from '~/test/render';
import { useTeamOf } from '~/test/team';
import { AlsoHere } from './AlsoHere';

it('names who has the same thing open, and only then', async () => {
  useTeamOf();
  renderNebula(<AlsoHere />, { view: { selection: { kind: 'village', id: 'v1' } } });
  expect(await screen.findByText('Ada Lovelace is looking at this too')).toBeInTheDocument();
});

it('says nothing of who looks elsewhere', async () => {
  const { asked } = useTeamOf();
  renderNebula(<AlsoHere />, { view: { selection: { kind: 'village', id: 'v2' } } });
  await waitFor(() => expect(asked).toHaveLength(1));
  expect(screen.queryByText(/looking at this/)).not.toBeInTheDocument();
});
