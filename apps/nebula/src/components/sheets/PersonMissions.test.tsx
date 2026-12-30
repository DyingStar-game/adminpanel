import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { PersonMissions } from './PersonMissions';

it('has the missions someone took, each leading to its page', async () => {
  useInProcessBff();
  renderNebula(<PersonMissions id={socialIds.reporter} />);
  const links = await screen.findAllByRole('link');
  expect(links).toHaveLength(2);
  expect(links[0]).toHaveAttribute('href', expect.stringContaining('/missions/'));
});

it('says when there are none', async () => {
  useInProcessBff();
  renderNebula(<PersonMissions id="0b1d0000-0000-4000-8000-000000000000" />);
  expect(await screen.findByText('No mission taken yet.')).toBeInTheDocument();
});
