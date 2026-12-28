import type { ComponentProps } from 'react';
import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds } from '@dyingstar-admin/testing';
import type { LawInFile } from '@/lib/lawFile';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawImportRow } from './LawImportRow';

const law: LawInFile = {
  act: 'theft',
  steps: [[{ type: 'fine', amount: 200 }]],
  title: { en: 'No stealing' },
  description: { en: 'What is not yours stays there.' },
};

const renderRow = (props: Partial<ComponentProps<typeof LawImportRow>> = {}) => {
  const onTake = vi.fn();
  const onOpen = vi.fn();
  renderWithProviders(
    <LawImportRow
      law={law}
      draft={{ ...law, authorityId: simulationIds.ares, enforced: false }}
      findings={[]}
      refusal={undefined}
      byId={false}
      taken
      ready
      importedId={undefined}
      onTake={onTake}
      onOpen={onOpen}
      {...props}
    />,
  );
  return { onTake, onOpen };
};

it('shows the rules of a law and lets it be left out', async () => {
  useInProcessBff();
  const { onTake } = renderRow();
  await userEvent.click(screen.getByText('See its rules'));
  expect(await screen.findByText(/Fine of 200 credits/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('switch', { name: 'Import “No stealing”' }));
  expect(onTake).toHaveBeenCalledWith(false);
});

it('says what is missing, refused, or to be checked', () => {
  useInProcessBff();
  renderRow({ draft: null, ready: false, byId: true, refusal: 'Fine too high' });
  expect(screen.getByText(/A zone or a place is missing/)).toBeInTheDocument();
  expect(screen.getByText('Fine too high')).toBeInTheDocument();
  expect(screen.getByText(/spares a player or a corporation by id/)).toBeInTheDocument();
  expect(screen.getByRole('switch')).toBeDisabled();
});

it('opens a law once it is imported', async () => {
  useInProcessBff();
  const { onOpen } = renderRow({ importedId: 'law-1' });
  expect(screen.queryByRole('switch')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(onOpen).toHaveBeenCalledWith('law-1');
});
