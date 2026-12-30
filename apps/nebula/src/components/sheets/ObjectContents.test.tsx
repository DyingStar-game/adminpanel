import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { createDataset, haulingCrate, ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { ObjectContents } from './ObjectContents';

const PERMISSIONS = { permissions: ['persistence.read' as const] };
const find = (id: string) => {
  const item = createDataset().find((i) => i.object_uuid === id);
  if (!item) throw new Error(`No ${id} in the dataset`);
  return item;
};

it('tells the parts of a truck from its load, and leads to what it is in', async () => {
  const stolen = {
    ...haulingCrate,
    object_data: {
      ...haulingCrate.object_data,
      content: { mineral: 'gold', mass_kg: 84, stolen: { by: 'x', at: 1 } },
    },
  };
  useInProcessBff([...createDataset(), stolen]);
  const truck = find(ids.vehicle);
  const slots = {
    ...truck,
    object_data: { ...truck.object_data, components: { slot_rr: '' }, scenename: 'new.tscn' },
  };
  renderNebula(<ObjectContents item={slots} holder={find(ids.planet)} />, PERMISSIONS);
  expect(await screen.findByRole('link', { name: 'SandBox' })).toBeInTheDocument();
  expect(await screen.findByRole('link', { name: 'Crate · Gold' })).toBeInTheDocument();
  expect(screen.getByText('Stolen')).toBeInTheDocument();
  expect(screen.getByText('Empty')).toBeInTheDocument();
  expect(screen.getByText('Rear right')).toBeInTheDocument();
});

it('draws a vehicle the panel knows, its parts in place', async () => {
  useInProcessBff();
  renderNebula(<ObjectContents item={find(ids.vehicle)} holder={undefined} />, PERMISSIONS);
  expect(await screen.findByRole('img', { name: /truck/i })).toBeInTheDocument();
  expect(screen.queryByText('Parts')).toBeNull();
});

it('takes no room for an empty thing on the ground', async () => {
  useInProcessBff();
  const { container } = renderNebula(<ObjectContents item={find(ids.rock)} holder={undefined} />);
  await expect.poll(() => container.querySelector('section')).toBeNull();
});
