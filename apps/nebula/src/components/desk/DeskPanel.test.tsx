import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { useView } from '~/stores/view';
import { DeskPanel } from './DeskPanel';

it('goes from one desk to the other, and closes', async () => {
  useInProcessBff();
  renderNebula(<DeskPanel desk="reports" bodies={[]} />, {
    permissions: ['social.moderate', 'persistence.read'],
    view: { desk: 'reports' },
  });
  expect(await screen.findByRole('button', { name: 'Reports', pressed: true })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /the past included/ })).toHaveAttribute(
    'href',
    expect.stringContaining('/moderation'),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Place names' }));
  expect(useView.getState().desk).toBe('placeNames');
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(useView.getState().desk).toBeNull();
});

it('only has the desks of the account', async () => {
  useInProcessBff();
  renderNebula(<DeskPanel desk="placeNames" bodies={[]} />, { permissions: ['persistence.read'] });
  expect(await screen.findByRole('button', { name: 'Place names' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reports' })).not.toBeInTheDocument();
});
