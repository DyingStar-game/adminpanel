import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderNebula } from '~/test/render';
import { DeskNote } from './DeskNote';

it('tells an empty list from a service that does not answer', async () => {
  const { unmount } = renderNebula(<DeskNote failed={false} empty none="Nobody." />);
  expect(await screen.findByRole('status')).toHaveTextContent('Nobody.');
  unmount();
  renderNebula(<DeskNote failed empty={false} none="Nobody." />);
  expect(await screen.findByRole('status')).toHaveTextContent(/does not answer/);
});
