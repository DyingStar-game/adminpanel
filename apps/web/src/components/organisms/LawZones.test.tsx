import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds, simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawZones } from './LawZones';

it('draws a zone for the power above all the others', async () => {
  const bff = useInProcessBff();
  const onSaved = vi.fn();
  renderWithProviders(<LawZones onSaved={onSaved} />);
  const draw = await screen.findByRole('button', { name: 'Create the zone' });
  expect(draw).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Name of the zone'), 'Well');
  const east = screen.getByLabelText('To the east (m)');
  await userEvent.clear(east);
  await userEvent.type(east, '-40');
  await userEvent.click(draw);
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.stringMatching(/^poi:/)));
  expect(bff.law.writes).toEqual([
    {
      call: 'POST /zones',
      body: {
        authorityId: simulationIds.ares,
        placeId: simulationIds.m0002,
        name: 'Well',
        eastM: -40,
        northM: 0,
        radiusM: 30,
      },
    },
  ]);
});

it('moves or removes a zone drawn here, not those of the game', async () => {
  const bff = useInProcessBff();
  renderWithProviders(<LawZones authorityId={simulationIds.ares} />);
  const square = await screen.findByRole('button', { name: 'Market square' });
  expect(screen.queryByRole('button', { name: /Depot/ })).toBeNull();
  await userEvent.click(square);
  const radius = screen.getByLabelText('Radius (m)');
  await userEvent.clear(radius);
  await userEvent.type(radius, '80');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await vi.waitFor(() =>
    expect(bff.law.writes).toMatchObject([
      { call: `PATCH /zones/${lawIds.square}`, body: { name: 'Market square', radiusM: 80 } },
    ]),
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Market square' }));
  await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
  await vi.waitFor(() => expect(bff.law.writes).toHaveLength(2));
  expect(bff.law.writes[1]).toMatchObject({ call: `DELETE /zones/${lawIds.square}` });
});
