import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { happening } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { VillageEvents } from './VillageEvents';

it('shows the next few events of its village only', async () => {
  const events = [
    ...Array.from({ length: 6 }, (_, i) => happening({ id: `${i}`, from: 9999, to: 99999 })),
    happening({ id: 'other', villageId: 'b', kind: 'convoy' }),
  ];
  renderNebula(<VillageEvents villageId="a" eventful={{ events, now: 0, failed: false }} />);
  expect(await screen.findAllByText('Inspection')).toHaveLength(4);
  expect(screen.queryByText('Refugees')).not.toBeInTheDocument();
});
