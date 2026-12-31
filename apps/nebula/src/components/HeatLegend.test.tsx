import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderNebula } from '~/test/render';
import { HeatLegend } from './HeatLegend';

it('says what the heat is', async () => {
  renderNebula(<HeatLegend />, {
    view: { subject: 'economy', layers: { economy: 'transport' } },
  });
  expect(await screen.findByText(/ordered and not delivered yet/)).toBeInTheDocument();
  expect(screen.getByText(/a little.*a lot/)).toBeInTheDocument();
});
