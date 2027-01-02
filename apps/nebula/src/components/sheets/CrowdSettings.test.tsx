import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '~/i18n';
import { CrowdSettings } from './CrowdSettings';

const set = vi.fn();
vi.mock('~/hooks/useAccess', () => ({ useAccess: () => () => true }));
vi.mock('~/hooks/useForecast', () => ({
  useSaveVillageSettings: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('~/hooks/useVillageCrowd', () => ({
  useSetPopulation: () => ({ mutate: set, isPending: false }),
  useVillageCrowd: () => ({
    size: 500,
    shown: 300,
    inhabitants: 900,
    settings: { crowd_curfew_hour: 22 },
  }),
}));

it('shows what players see, and changes the inhabitants in two clicks', async () => {
  render(<CrowdSettings villageId="v" />);
  expect(screen.getByText(/500/)).toBeInTheDocument();
  const input = screen.getByRole('spinbutton');
  await userEvent.clear(input);
  await userEvent.type(input, '1200');
  await userEvent.click(screen.getByRole('button', { name: /inhabitants|habitants/i }));
  await userEvent.click(screen.getByRole('button', { name: /inhabitants|habitants/i }));
  expect(set).toHaveBeenCalledWith(1200, expect.anything());
});
