import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mark } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { MissionEditor } from './MissionEditor';

const show = (pays: boolean) => {
  const onSend = vi.fn();
  renderNebula(
    <MissionEditor
      villages={[mark({ id: 'v', name: 'M0001', kind: 'village' })]}
      pays={pays}
      pending={false}
      onSend={onSend}
      onClose={() => {}}
    />,
  );
  return onSend;
};
const type = (name: string, text: string) =>
  userEvent.type(screen.getByRole('textbox', { name }), text);

it('offers a mission once it is told in both languages and leads somewhere', async () => {
  const onSend = show(true);
  await userEvent.type(await screen.findByRole('combobox', { name: 'Village to go to' }), 'm0001');
  await type('Title (French)', 'Le puits');
  await type('What it tells the players (French)', 'Allez voir.');
  await type('Title (English)', 'The well');
  expect(screen.queryByRole('button', { name: 'Offer it' })).not.toBeInTheDocument();
  await type('What it tells the players (English)', 'Go and see.');
  await type('Credits', '50');
  await userEvent.click(screen.getByRole('button', { name: 'Offer it' }));
  expect(screen.getByText(/The treasury puts 50 credits aside/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Yes, offer it' }));
  expect(onSend).toHaveBeenCalledWith({
    villageId: 'v',
    title: { fr: 'Le puits', en: 'The well' },
    text: { fr: 'Allez voir.', en: 'Go and see.' },
    players: 1,
    hours: 72,
    credits: 50,
  });
});

it('asks nothing of money to who may not spend it', async () => {
  show(false);
  await screen.findByRole('combobox', { name: 'Village to go to' });
  expect(screen.queryByRole('textbox', { name: 'Credits' })).not.toBeInTheDocument();
});
