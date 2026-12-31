import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { lawIds, simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawFindings } from './LawFindings';

const other = {
  id: lawIds.parking,
  title: { en: 'Keep the depot clear', fr: 'Dépôt dégagé' },
  authorityId: simulationIds.ares,
  powerName: 'ARES',
  enforced: true,
};

it('says what does not hold together, with the other law and its level', async () => {
  useInProcessBff();
  renderWithProviders(
    <LawFindings
      findings={[
        { code: 'never_met', severity: 'error' },
        { code: 'punished_twice', severity: 'warning', detail: 'same', other },
        { code: 'exemption_undone', severity: 'warning', detail: 'authorization:depot', other },
        { code: 'unknown_place', severity: 'warning', detail: lawIds.commune },
      ]}
    />,
  );
  expect(
    await screen.findByText(
      /in the same cases, by « Keep the depot clear » \(ARES \(federation\), In force\)/,
    ),
  ).toBeInTheDocument();
  expect(screen.getByLabelText('Refused')).toBeInTheDocument();
  expect(screen.getByText(/Holders of the authorization “depot”: spared here/)).toBeInTheDocument();
  expect(screen.getByText(/not under this power: M0002/)).toBeInTheDocument();
});

it('says when there is nothing', () => {
  useInProcessBff();
  renderWithProviders(<LawFindings findings={[]} />);
  expect(screen.getByText('Nothing inconsistent found.')).toBeInTheDocument();
});
