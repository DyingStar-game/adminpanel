import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { createLawDataset, organisationIds, type LawDataset } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawRules } from './LawRules';

const [parking, damage] = createLawDataset().laws as [
  LawDataset['laws'][number],
  LawDataset['laws'][number],
];

it('says a law in sentences', async () => {
  useInProcessBff();
  renderWithProviders(<LawRules law={parking} />);
  expect(await screen.findByText('Zone: Cargo depot')).toBeInTheDocument();
  expect(screen.getByText('Holders of the authorization “depot-parking”')).toBeInTheDocument();
  expect(
    screen.getByText(/Fine of 200 credits \+ 2 standing points lost in transport/),
  ).toHaveTextContent('Offence 2 and after:');
  expect(screen.getByText('10 minutes')).toBeInTheDocument();
  expect(screen.getByText('When repealed')).toBeInTheDocument();
});

it('says groups and values worked out from others', async () => {
  useInProcessBff();
  renderWithProviders(
    <LawRules
      law={{
        ...damage,
        conditions: [
          {
            attribute: 'cost',
            op: 'at_least',
            value: { attribute: 'balance', times: 0.1, plus: 5 },
          },
          { op: 'none', of: [{ attribute: 'member', op: 'one_of', values: ['yes'] }] },
        ],
      }}
    />,
  );
  expect(
    await screen.findByText('Cost of the repair: 0.1 × Their account + 5 credits or more'),
  ).toBeInTheDocument();
  expect(screen.getByText('Except when one of these is met')).toBeInTheDocument();
  expect(screen.getByText('Belongs to this power: Yes')).toBeInTheDocument();
});

it('says a fine that grows, hours, and who is spared by name', async () => {
  useInProcessBff();
  renderWithProviders(
    <LawRules
      law={{
        ...damage,
        exemptions: [
          { type: 'corporation', id: organisationIds.logistics },
          { type: 'standing', domain: 'mining', min: 20 },
        ],
      }}
    />,
  );
  expect(
    await screen.findByText(/Fine of 1 × Cost of the repair, above 0 credits/),
  ).toBeInTheDocument();
  expect(screen.getByText('Always')).toBeInTheDocument();
  expect(screen.getByText('Standing of 20 or more in mining')).toBeInTheDocument();
  expect(screen.getByText(/The corporation/)).toBeInTheDocument();
});

it('says what a good deed earns, and who a law bears on', async () => {
  useInProcessBff();
  renderWithProviders(
    <LawRules
      law={{
        ...damage,
        act: 'return',
        subjects: ['player', 'npc'],
        steps: [
          [
            { type: 'reward', amount: 50, per: { attribute: 'kg', rate: 2, above: 0 } },
            { type: 'praise', domain: 'delivery', points: 1 },
          ],
        ],
      }}
    />,
  );
  expect(await screen.findByText('What it earns')).toBeInTheDocument();
  expect(
    screen.getByText(/Reward of 50 credits \+ 2 × Weight, above 0 kg \+ 1 standing point won/),
  ).toHaveTextContent('Time 1:');
  expect(screen.getByText('Players, Simulated citizens')).toBeInTheDocument();
});
