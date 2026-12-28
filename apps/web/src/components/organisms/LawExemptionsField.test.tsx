import { useForm } from 'react-hook-form';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createLawCatalogue } from '@dyingstar-admin/testing';
import { emptyLaw, newExemption, type LawForm } from '@/lib/laws';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawExemptionsField } from './LawExemptionsField';

const catalogue = createLawCatalogue();

function Harness({ values }: { values: Partial<LawForm> }) {
  const form = useForm<LawForm>({ defaultValues: { ...emptyLaw(), ...values } });
  return <LawExemptionsField form={form} catalogue={catalogue} />;
}

it('asks what each kind of exemption needs', async () => {
  useInProcessBff();
  renderWithProviders(<Harness values={{ exemptions: [newExemption({ code: 'pass' })] }} />);
  expect(screen.getByLabelText('Authorization')).toHaveValue('pass');
  const pick = async (name: string) => {
    await userEvent.click(screen.getByRole('combobox', { name: 'Who' }));
    await userEvent.click(await screen.findByRole('option', { name }));
  };
  await pick('A good standing');
  expect(screen.getByLabelText('At least')).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Domain' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Remove exemption 1' }));
  expect(screen.queryByRole('group', { name: 'Exemption 1' })).toBeNull();
});
