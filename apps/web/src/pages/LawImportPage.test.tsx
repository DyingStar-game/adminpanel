import { expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createLawDataset, lawIds, simulationIds } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { lawsToFile } from '@/lib/lawFile';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawImportPage } from './LawImportPage';

const source = createLawDataset();
const exported = () =>
  lawsToFile(source.laws.slice(0, 2), {
    zones: source.zones.items,
    places: source.jurisdictions,
    powers: source.powers,
  });

const renderPage = (content: unknown) => {
  const onOpenLaw = vi.fn();
  renderWithProviders(
    <PermissionsContext.Provider value={['law.write']}>
      <LawImportPage onBack={vi.fn()} onOpenLaw={onOpenLaw} />
    </PermissionsContext.Provider>,
  );
  fireEvent.change(screen.getByLabelText('File of laws'), {
    target: { value: typeof content === 'string' ? content : JSON.stringify(content) },
  });
  return onOpenLaw;
};

it('imports the laws kept, on trial, and opens one', async () => {
  const bff = useInProcessBff();
  const onOpenLaw = renderPage(exported());
  await userEvent.click(
    await screen.findByRole('switch', { name: 'Import “You break it, you pay for it”' }),
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Import 1 law on trial' }));
  expect(await screen.findByText('Imported')).toBeInTheDocument();
  expect(bff.law.writes).toHaveLength(1);
  expect(bff.law.writes[0]).toMatchObject({
    call: 'POST /laws',
    body: { act: 'parking', enforced: false, authorityId: simulationIds.ares },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(onOpenLaw).toHaveBeenCalledWith(expect.any(String));
});

it('waits for the zone it does not find, then writes the one chosen', async () => {
  const bff = useInProcessBff();
  const file = exported();
  const lost = 'poi:99999999-9999-4999-8999-999999999999';
  renderPage({
    ...file,
    names: { [lost]: { type: 'zone', name: 'Old square', place: 'Elsewhere' } },
    laws: [{ ...file.laws[0], conditions: [{ attribute: 'zone', op: 'one_of', values: [lost] }] }],
  });
  expect(await screen.findByText('A zone or a place is missing: choose it above.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Import 0 laws on trial' })).toBeDisabled();
  await userEvent.click(screen.getByRole('combobox', { name: 'Old square (Elsewhere)' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Market square (M0002)' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Import 1 law on trial' }));
  await screen.findByText('Imported');
  expect(JSON.stringify(bff.law.writes[0]?.body)).toContain(`poi:${lawIds.square}`);
});

it('keeps out a law that is refused, and says why', async () => {
  const bff = useInProcessBff();
  bff.law.data.review = [{ code: 'never_met', severity: 'error' }];
  const file = exported();
  renderPage({ ...file, laws: [file.laws[0], { act: 'flying' }] });
  const list = await screen.findByRole('list', { name: 'Laws of the file' });
  expect(await within(list).findByText(/contradict/)).toBeInTheDocument();
  expect(within(list).getByText(/Law no\. 2/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Import 0 laws on trial' })).toBeDisabled();
});

it('says when the text is not a file of laws', () => {
  useInProcessBff();
  renderPage('{');
  expect(screen.getByRole('alert')).toHaveTextContent('This text is not valid JSON.');
});

it('leaves out a law that is already here, unless it is asked for', async () => {
  const bff = useInProcessBff();
  bff.law.data.review = [{ code: 'punished_twice', severity: 'warning', detail: 'same' }];
  const file = exported();
  renderPage({ ...file, laws: [file.laws[0]] });
  const pick = await screen.findByRole('switch', { name: 'Import “Keep the depot clear”' });
  await vi.waitFor(() => expect(pick).toBeEnabled());
  expect(pick).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'Import 0 laws on trial' })).toBeDisabled();
  await userEvent.click(pick);
  expect(screen.getByRole('button', { name: 'Import 1 law on trial' })).toBeEnabled();
});
