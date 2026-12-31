import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createSocialDataset } from '@dyingstar-admin/testing';
import { renderNebula } from '~/test/render';
import { ReportItem } from './ReportItem';

const [first, second] = createSocialDataset().reports;

it('says why, by whom, and is left out by a click', async () => {
  const onCheck = vi.fn();
  if (first) renderNebula(<ReportItem report={first} mine checked onCheck={onCheck} />);
  expect(await screen.findByText(/^ddurieux · /)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('checkbox'));
  expect(onCheck).toHaveBeenCalledWith(false);
});

it('says whose it is when it is above one’s level', async () => {
  if (second)
    renderNebula(<ReportItem report={second} mine={false} checked={false} onCheck={vi.fn()} />);
  expect(await screen.findByText(/in hand · for the .* level/)).toBeInTheDocument();
  expect(screen.getByRole('checkbox')).toBeDisabled();
});
