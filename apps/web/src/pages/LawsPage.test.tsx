import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds, simulationIds } from '@dyingstar-admin/testing';
import { LawsSearchSchema, type LawsSearch } from '@/lib/laws';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawsPage } from './LawsPage';

const renderPage = (search: Partial<LawsSearch> = {}) => {
  const onSearchChange = vi.fn();
  const onOpenLaw = vi.fn();
  renderWithProviders(
    <LawsPage
      search={LawsSearchSchema.parse(search)}
      onSearchChange={onSearchChange}
      onNewLaw={vi.fn()}
      onImport={vi.fn()}
      onOpenLaw={onOpenLaw}
      onOpenPlayer={vi.fn()}
    />,
  );
  return { onSearchChange, onOpenLaw };
};

describe('LawsPage (ADR 0034)', () => {
  it('lists the laws in their last version and filters by power', async () => {
    useInProcessBff();
    const { onSearchChange, onOpenLaw } = renderPage({ page: 1 });
    const table = await screen.findByRole('table', { name: 'Laws' });
    await userEvent.click(await within(table).findByText('Keep the depot clear'));
    expect(onOpenLaw).toHaveBeenCalledWith(lawIds.parking);
    expect(await within(table).findByLabelText('1 inconsistency')).toBeInTheDocument();
    expect(screen.getByText('1–2 of 2')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: 'Power' }));
    await userEvent.click(await screen.findByRole('option', { name: 'ARES (federation)' }));
    expect(onSearchChange).toHaveBeenCalledWith(
      expect.objectContaining({ authority: simulationIds.ares, page: 1 }),
    );
  });

  it('shows the offences of a status, and the authorizations, from the URL', async () => {
    useInProcessBff();
    const { onSearchChange } = renderPage({ tab: 'offences', status: 'observed' });
    expect(await screen.findByText('Fine of 340 credits')).toBeInTheDocument();
    expect(screen.queryByText('Fine of 200 credits, 150 taken')).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'Authorizations' }));
    expect(onSearchChange).toHaveBeenCalledWith(expect.objectContaining({ tab: 'authorizations' }));
  });

  it('exports the laws that stand as a file', async () => {
    useInProcessBff();
    const blobs: Blob[] = [];
    const create = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:laws';
    });
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderPage({ page: 1 });
    const button = screen.getByRole('button', { name: 'Export the laws' });
    await vi.waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    await vi.waitFor(() => expect(click).toHaveBeenCalled());
    const file = JSON.parse((await blobs[0]?.text()) ?? '') as { laws: unknown[] };
    expect(file).toMatchObject({ format: 'dyingstar-laws', version: 1 });
    expect(file.laws).toHaveLength(2);
    click.mockRestore();
    vi.unstubAllGlobals();
  });
});
