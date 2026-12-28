import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { createLawCatalogue, simulationIds } from '@dyingstar-admin/testing';
import { emptyLaw, lawFormSchema, lawToCreate, type LawForm } from '@/lib/laws';
import { renderWithProviders } from '@/test/render';
import { LawWordsField } from './LawWordsField';

function Harness({ onValid }: { onValid: (form: LawForm) => void }) {
  const form = useForm<LawForm>({
    resolver: zodResolver(lawFormSchema(createLawCatalogue())),
    defaultValues: emptyLaw(simulationIds.ares),
  });
  return (
    <form onSubmit={(event) => void form.handleSubmit(onValid)(event)}>
      <LawWordsField
        form={form}
        languages={[
          { code: 'en', name: 'English' },
          { code: 'fr', name: 'French' },
        ]}
      />
      <button>Save</button>
    </form>
  );
}

it('writes a law one language at a time, and one is enough', async () => {
  const onValid = vi.fn<(form: LawForm) => void>();
  renderWithProviders(<Harness onValid={onValid} />);
  // The viewer's language first; one field for each, not one by language.
  expect(await screen.findByRole('tab', { name: /^English/, selected: true })).toBeVisible();
  expect(screen.getAllByRole('textbox')).toHaveLength(2);
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findAllByText('Needed')).toHaveLength(2);

  await userEvent.click(screen.getByRole('tab', { name: /^French/ }));
  await userEvent.type(screen.getByLabelText('Title'), 'Titre');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onValid).not.toHaveBeenCalled();
  await userEvent.type(screen.getByLabelText('Text'), 'Texte');
  expect(screen.getByRole('tab', { name: /^English ?to translate/ })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await vi.waitFor(() => expect(onValid).toHaveBeenCalled());
  expect(lawToCreate(onValid.mock.calls[0]?.[0] as LawForm)).toMatchObject({
    title: { fr: 'Titre' },
    description: { fr: 'Texte' },
  });
});
