import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { subjectOf } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { HeatLegend } from './HeatLegend';
import { LayerPicker } from './LayerPicker';

it('lays a thing over the map, and clears it', async () => {
  renderNebula(<LayerPicker layers={subjectOf('economy').layers ?? []} />, {
    view: { subject: 'economy' },
  });
  const transport = await screen.findByRole('button', { name: 'Transport' });
  await userEvent.click(transport);
  expect(transport).toHaveAttribute('aria-pressed', 'true');
  expect(useView.getState().layers).toEqual({ economy: 'transport' });
  await userEvent.click(transport);
  expect(transport).toHaveAttribute('aria-pressed', 'false');
});

it('opens a subject with its own layer, and remembers it was cleared', async () => {
  renderNebula(<LayerPicker layers={subjectOf('nature').layers ?? []} />, {
    view: { subject: 'nature' },
  });
  const weather = await screen.findByRole('button', { name: 'Weather' });
  expect(weather).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(weather);
  expect(useView.getState().layers.nature).toBeNull();
  expect(weather).toHaveAttribute('aria-pressed', 'false');
});

it('leaves another layer to its own legend', async () => {
  const { container } = renderNebula(<HeatLegend />, { view: { subject: 'nature' } });
  expect(container).toHaveTextContent('');
});
