import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderNebula } from '~/test/render';
import { PeriodPicker } from './PeriodPicker';

it('says which period is looked at, and changes it', async () => {
  const onChange = vi.fn();
  renderNebula(<PeriodPicker label="How far" periods={[1, 7]} value={1} onChange={onChange} />);
  expect(await screen.findByRole('button', { name: '1 day', pressed: true })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '7 days', pressed: false }));
  expect(onChange).toHaveBeenCalledWith(7);
});
