import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createDataset, ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { useView } from '~/stores/view';
import { VehicleDrawing } from './VehicleDrawing';

it('opens the sheet of a part clicked in the drawing', async () => {
  useInProcessBff();
  const truck = createDataset().find((i) => i.object_uuid === ids.vehicle);
  if (!truck) throw new Error('No truck in the dataset');
  renderNebula(<VehicleDrawing item={truck} />, {
    permissions: ['persistence.read'],
  });
  const [part] = await screen.findAllByRole('link');
  if (!part) throw new Error('Nothing to click');
  await userEvent.click(part);
  expect(useView.getState().selection?.id).toBeTruthy();
});
