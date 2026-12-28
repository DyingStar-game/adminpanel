import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawEditPage } from './LawEditPage';

const renderPage = (
  props: { lawId?: string; fromId?: string } = {},
  permissions = ['law.write', 'law.enforce'],
) => {
  const onSaved = vi.fn();
  renderWithProviders(
    <PermissionsContext.Provider value={permissions}>
      <LawEditPage {...props} onSaved={onSaved} onCancel={vi.fn()} />
    </PermissionsContext.Provider>,
  );
  return onSaved;
};

it('starts from a ready-made law, for the only power there is', async () => {
  const bff = useInProcessBff();
  const onSaved = renderPage();
  await userEvent.click(await screen.findByRole('button', { name: 'You break it, you pay' }));
  await userEvent.click(screen.getByRole('tab', { name: 'French' }));
  expect(screen.getByLabelText('Title')).toHaveValue('Qui casse paie');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(bff.law.writes[0]?.body).toMatchObject({ act: 'damage', enforced: false });
});

it('copies a law in force as a new one on trial', async () => {
  const bff = useInProcessBff();
  const onSaved = renderPage({ fromId: lawIds.parking }, ['law.write']);
  expect(await screen.findByLabelText('Title')).toHaveValue('Keep the depot clear');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(bff.law.writes[0]).toMatchObject({ call: 'POST /laws', body: { enforced: false } });
});

it('keeps a law in force from a narrator', async () => {
  useInProcessBff();
  renderPage({ lawId: lawIds.parking }, ['law.write']);
  expect(await screen.findByText(/only a narration lead may change it/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
});
