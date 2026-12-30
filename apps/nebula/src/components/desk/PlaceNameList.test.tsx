import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createDataset, createDiscoveries, ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { body } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { useView } from '~/stores/view';
import { PlaceNameList } from './PlaceNameList';

it('opens a name over its place, on its own planet', async () => {
  useInProcessBff([...createDataset(), ...createDiscoveries()]);
  renderNebula(<PlaceNameList bodies={[body({ id: 'planet', model: 'tarsis_3' })]} />, {
    permissions: ['persistence.read'],
  });
  const [first] = await screen.findAllByRole('button');
  if (first) await userEvent.click(first);
  expect(useView.getState()).toMatchObject({
    bodyId: 'planet',
    subject: 'objects',
    selection: { kind: 'placeName', id: ids.discoveryEcho },
    target: { markId: ids.caveEcho },
  });
});
