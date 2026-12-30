import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { ObjectContents } from './ObjectContents';

it('leads to what is inside, and to what it is in', async () => {
  useInProcessBff();
  renderNebula(<ObjectContents id={ids.vehicle} holder={ids.planet} />, {
    permissions: ['persistence.read'],
  });
  expect(await screen.findByRole('link', { name: 'SandBox' })).toBeInTheDocument();
  expect(await screen.findByText(/^\d+ things inside$/)).toBeInTheDocument();
  expect(screen.getAllByRole('listitem').length).toBeGreaterThan(1);
});

it('takes no room for an empty thing on the ground', async () => {
  useInProcessBff();
  const { container } = renderNebula(<ObjectContents id={ids.rock} holder={undefined} />);
  await expect.poll(() => container.querySelector('section')).toBeNull();
});
