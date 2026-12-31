import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { createUniversesimulatorDataset, simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { OrderLeg } from './OrderLeg';

const order = createUniversesimulatorDataset().orders.find(
  (o) => o.id === simulationIds.waterOrder,
);
const leg = order?.legs?.[1];
if (!leg) throw new Error('The fixtures have a second leg');

it('has the mission that offers it, and says when nobody took it', async () => {
  useInProcessBff();
  renderNebula(<OrderLeg leg={leg} from="F0001" to="M0002" />, { permissions: ['mission.read'] });
  expect(await screen.findByRole('link', { name: /Transport 600/ })).toBeInTheDocument();
  expect(screen.getByText('Nobody took it yet.')).toBeInTheDocument();
});

it('is one place when it is dug there; no mission for who may not read them', async () => {
  useInProcessBff();
  renderNebula(<OrderLeg leg={leg} from="M0002" to="M0002" />);
  expect(await screen.findByText('M0002')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
