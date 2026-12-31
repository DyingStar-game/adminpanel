import { useState } from 'react';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderNebula } from '~/test/render';
import { VillagePicker } from './VillagePicker';

const villages = Array.from({ length: 60 }, (_, i) => ({ id: `${i}`, name: `M${100 + i}` }));
function Held() {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  return <VillagePicker villages={villages} picked={picked} onChange={setPicked} />;
}

it('takes villages one by one, or all those the filter keeps', async () => {
  renderNebula(<Held />);
  expect(await screen.findAllByRole('checkbox')).toHaveLength(50);
  expect(screen.getByText('10 more: type a name')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('checkbox', { name: 'M100' }));
  await userEvent.type(screen.getByRole('searchbox'), 'M11');
  await userEvent.click(await screen.findByRole('button', { name: 'Take these 10' }));
  expect(screen.getByRole('status')).toHaveTextContent('11 villages chosen');
  await userEvent.click(screen.getByRole('button', { name: 'Leave these 10' }));
  expect(screen.getByRole('status')).toHaveTextContent('1 village chosen');
});
