import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawPreview } from './LawPreview';

it('tries a law on an example', async () => {
  useInProcessBff();
  renderWithProviders(
    <LawPreview
      act="driving"
      rules={{
        act: 'driving',
        conditions: [{ attribute: 'speed', op: 'at_least', value: 30 }],
        steps: [
          [{ type: 'warning' }],
          [
            { type: 'fine', amount: 0, per: { attribute: 'speed', rate: 5, above: 30 } },
            { type: 'standing', domain: 'transport', points: 1 },
          ],
        ],
      }}
    />,
  );
  const speed = await screen.findByLabelText('Speed (km/h)');
  await userEvent.type(speed, '20');
  await userEvent.click(screen.getByRole('button', { name: 'Try' }));
  expect(await screen.findByText(/No offence/)).toBeInTheDocument();

  await userEvent.clear(speed);
  await userEvent.type(speed, '50');
  const repeat = screen.getByLabelText('Which offence is it?');
  await userEvent.clear(repeat);
  await userEvent.type(repeat, '2');
  await userEvent.click(screen.getByRole('button', { name: 'Try' }));
  expect(await screen.findByText('Fine of 100 credits')).toBeInTheDocument();
  expect(screen.getByText('1 standing point lost in transport')).toBeInTheDocument();
});

it('waits for rules that read', () => {
  useInProcessBff();
  renderWithProviders(<LawPreview act="driving" rules={null} />);
  expect(screen.getByRole('button', { name: 'Try' })).toBeDisabled();
  expect(screen.getByText('Finish the rules first.')).toBeInTheDocument();
});

it('tries a reward on an example', async () => {
  useInProcessBff();
  renderWithProviders(
    <LawPreview
      act="return"
      rules={{
        act: 'return',
        conditions: [],
        steps: [
          [
            { type: 'reward', amount: 0, per: { attribute: 'kg', rate: 2, above: 0 } },
            { type: 'praise', domain: 'delivery', points: 1 },
          ],
        ],
      }}
    />,
  );
  await userEvent.type(await screen.findByLabelText('Weight (kg)'), '40');
  await userEvent.click(screen.getByRole('button', { name: 'Try' }));
  expect(await screen.findByText('It is a good deed:')).toBeInTheDocument();
  expect(screen.getByText('Reward of 80 credits')).toBeInTheDocument();
  expect(screen.getByText('1 standing point won in delivery')).toBeInTheDocument();
});
