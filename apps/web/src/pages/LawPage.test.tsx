import { expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawPage } from './LawPage';

const renderPage = (lawId: string) => {
  const onOpenLaw = vi.fn();
  renderWithProviders(
    <LawPage
      lawId={lawId}
      onBack={vi.fn()}
      onEdit={vi.fn()}
      onCopy={vi.fn()}
      onOpenLaw={onOpenLaw}
      onOpenPlayer={vi.fn()}
    />,
  );
  return onOpenLaw;
};

it('shows what a law says, has done, and its history', async () => {
  useInProcessBff();
  const onOpenLaw = renderPage(lawIds.parking);
  expect(await screen.findByRole('heading', { name: 'Keep the depot clear' })).toBeInTheDocument();
  expect(await screen.findByText('Zone: Cargo depot')).toBeInTheDocument();
  expect(screen.getByRole('table', { name: 'What it has done' })).toBeInTheDocument();
  expect(await screen.findByText('Fine of 200 credits, 150 taken', { exact: false })).toBeVisible();
  const history = screen.getByRole('table', { name: 'History' });
  await userEvent.click(await within(history).findByText('Over'));
  expect(onOpenLaw).toHaveBeenCalledWith(lawIds.parkingBefore);
});

it('leads from an old version to the next', async () => {
  useInProcessBff();
  const onOpenLaw = renderPage(lawIds.parkingBefore);
  await userEvent.click(await screen.findByRole('button', { name: 'Open the next version' }));
  expect(onOpenLaw).toHaveBeenCalledWith(lawIds.parking);
});

it('says so when there is no such law', async () => {
  useInProcessBff();
  renderPage(lawIds.offence);
  expect(await screen.findByText('This law does not exist.')).toBeInTheDocument();
});
