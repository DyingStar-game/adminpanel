import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { PlayerPast } from './PlayerPast';

it('gives reputation, sanctions and what is in force', async () => {
  useInProcessBff();
  renderNebula(<PlayerPast playerId={socialIds.griefer} />);
  expect(await screen.findByText('-27')).toBeInTheDocument();
  expect(screen.getByText(/Griefing at the spawn/)).toBeInTheDocument();
});

it('says when it cannot be read', async () => {
  useInProcessBff();
  renderNebula(<PlayerPast playerId="0b1d0000-0000-4000-8000-000000000000" />);
  expect(await screen.findByText(/could not be read/)).toBeInTheDocument();
});
