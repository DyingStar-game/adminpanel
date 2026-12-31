import { expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawConditions } from './LawConditions';

it('says groups within groups, each under what it asks', async () => {
  useInProcessBff();
  renderWithProviders(
    <LawConditions
      act="driving"
      conditions={[
        {
          op: 'any',
          of: [
            { attribute: 'speed', op: 'at_least', value: 50 },
            { op: 'all', of: [{ attribute: 'zone', op: 'one_of', values: ['depot'] }] },
          ],
        },
      ]}
    />,
  );
  await screen.findByText('Speed: 50 km/h or more');
  const nested = screen.getByText('All of these').closest('li');
  expect(nested && within(nested).getByText('Zone: Cargo depot')).toBeInTheDocument();
  expect(screen.getByText('At least one of these')).toBeInTheDocument();
});
