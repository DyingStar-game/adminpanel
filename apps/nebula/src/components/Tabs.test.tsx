import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderNebula } from '~/test/render';
import { Tabs } from './Tabs';

const one = { id: 'a', label: 'One' };

it('switches, and says which is shown', async () => {
  const onPick = vi.fn();
  renderNebula(
    <Tabs label="About" tabs={[one, { id: 'b', label: 'Two' }]} active="a" onPick={onPick} />,
  );
  expect(await screen.findByRole('button', { name: 'One' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Two' }));
  expect(onPick).toHaveBeenCalledWith('b');
});

it('shows nothing when there is no choice', () => {
  renderNebula(<Tabs label="About" tabs={[one]} active="a" onPick={vi.fn()} />);
  expect(screen.queryByRole('group')).not.toBeInTheDocument();
});
