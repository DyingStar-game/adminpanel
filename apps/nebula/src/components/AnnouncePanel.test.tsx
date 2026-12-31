import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { body } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { AnnouncePanel } from './AnnouncePanel';

const planet = body({ model: 'tarsis_3', radius: 6e6 });

it('tells everybody in game something, once it said to how many', async () => {
  const { social } = useInProcessBff();
  renderNebula(<AnnouncePanel body={planet} />);
  expect(await screen.findByText(/^\d+ players? in game would read it/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Announce' })).not.toBeInTheDocument();
  await userEvent.type(screen.getByRole('textbox'), 'Storm tonight.');
  await userEvent.click(screen.getByRole('button', { name: 'Announce' }));
  expect(social.writes).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'Announce' }));
  expect(await screen.findByText(/^Sent to/)).toBeInTheDocument();
  expect(social.writes.at(-1)?.body).toMatchObject({ body: 'Storm tonight.' });
});

it('or only those around a place of the map', async () => {
  const { social } = useInProcessBff();
  renderNebula(<AnnouncePanel body={planet} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Around a place' }));
  expect(screen.getByText(/^Click the ground/)).toBeInTheDocument();
  await userEvent.type(screen.getByRole('textbox'), 'Leave the square.');
  expect(screen.queryByRole('button', { name: 'Announce' })).not.toBeInTheDocument();
  useView.getState().pointAt([0, 0, 1]);
  await userEvent.click(await screen.findByRole('button', { name: 'Announce' }));
  await userEvent.click(screen.getByRole('button', { name: 'Announce' }));
  expect(await screen.findByText('Sent to 1 player.')).toBeInTheDocument();
  expect(social.writes.at(-1)?.body).toMatchObject({
    area: { scene: 'tarsis_3', position: { x: 0, y: 0, z: 6e6 }, radiusM: 1000 },
  });
});
