import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderNebula } from '~/test/render';
import { useView } from '~/stores/view';
import { LifeLegend } from './LifeLegend';

it('says what the dots are, that they are a drawing, and switches them off', async () => {
  renderNebula(<LifeLegend running />, { view: { life: true } });
  expect(await screen.findByText('ore to carry')).toBeInTheDocument();
  expect(screen.getByTitle(/Drawn from open orders/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('switch', { name: 'Simulated life' }));
  expect(useView.getState().life).toBe(false);
  expect(screen.queryByText('ore to carry')).not.toBeInTheDocument();
});

it('stops with the simulation, and says so', async () => {
  renderNebula(<LifeLegend running={false} />, { view: { life: true } });
  expect(await screen.findByText('Stopped with the simulation.')).toBeInTheDocument();
});

it('tells the roads of the game from links without one, once they are known', async () => {
  const { unmount } = renderNebula(<LifeLegend running roads />, { view: { subject: 'economy' } });
  expect(await screen.findByText('no road in the game')).toBeInTheDocument();
  unmount();
  renderNebula(<LifeLegend running />, { view: { subject: 'economy' } });
  await screen.findByRole('switch');
  expect(screen.queryByText('no road in the game')).not.toBeInTheDocument();
});
