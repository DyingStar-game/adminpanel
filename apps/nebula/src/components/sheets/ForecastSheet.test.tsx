import { expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { ForecastSheet } from './ForecastSheet';

const show = (id: string, permissions: ('simulation.view' | 'simulation.manage')[]) =>
  renderNebula(<ForecastSheet village={{ id, name: 'M0002' }} onBack={vi.fn()} />, { permissions });

it('shows the days to come, tries a pay beside them, then saves it for this village', async () => {
  const { universesimulator } = useInProcessBff();
  show(ids.m0002, ['simulation.view', 'simulation.manage']);
  expect(await screen.findByRole('img', { name: 'Savings: 11,080 cr' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Apply to M0002' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('slider', { name: 'Itinerant worker’s pay, a day' }), {
    target: { value: '120' },
  });
  expect(
    await screen.findByRole('img', { name: 'Savings: 11,080 cr → 21,160 cr' }),
  ).toBeInTheDocument();
  expect(universesimulator.writes).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'Apply to M0002' }));
  expect(screen.getByRole('alert')).toHaveTextContent('60 cr → 120 cr');
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitFor(() =>
    expect(universesimulator.writes).toEqual([
      {
        call: 'PUT /population/settings',
        body: { scope: 'village', scopeKey: ids.m0002, key: 'pay_itinerant_day', value: 120 },
      },
    ]),
  );
  expect(await screen.findByRole('img', { name: 'Savings: 21,160 cr' })).toBeInTheDocument();
});

it('offers what may be tried to who may only look, but not to save it', async () => {
  useInProcessBff();
  show(ids.m0002, ['simulation.view']);
  await userEvent.click(await screen.findByRole('button', { name: 'More settings' }));
  fireEvent.change(screen.getByRole('slider', { name: 'Executive’s pay, a day' }), {
    target: { value: '0' },
  });
  expect(await screen.findByText('With what you try')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Apply to M0002' })).not.toBeInTheDocument();
});
