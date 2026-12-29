import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { network, stock, village } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { PastSheet } from './PastSheet';

it('draws the last days of a village, and goes back to it', async () => {
  const { universesimulator } = useInProcessBff();
  const level = universesimulator.data.levels.find((l) =>
    universesimulator.data.warehouses.some(
      (w) => w.id === l.warehouseId && w.villageId === ids.m0002,
    ),
  );
  const onBack = vi.fn();
  const [shown] = network({
    villages: [village(ids.m0002, [stock({ resourceId: level?.resourceId ?? '' })])],
  }).villages;
  if (!shown) throw new Error('no village');
  renderNebula(<PastSheet village={shown} onBack={onBack} />, { permissions: ['simulation.view'] });
  expect(await screen.findByRole('img', { name: /^People: [\d,]+$/ })).toBeInTheDocument();
  expect(screen.getAllByRole('img')).toHaveLength(2);
  await userEvent.click(screen.getByRole('button', { name: 'Back to the village' }));
  expect(onBack).toHaveBeenCalled();
});
