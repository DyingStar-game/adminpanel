import { expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { Hierarchy } from '~/lib/powers';
import { useView } from '~/stores/view';
import { mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { SubjectPanel } from './SubjectPanel';

const permissions = ['simulation.view', 'npc.view'] as const;

it('says how villages are in a sentence, and lists the worst first', async () => {
  useInProcessBff();
  const marks = [
    mark({ id: '1', name: 'Fine', health: 'ok' }),
    mark({ id: '2', name: 'Dry', health: 'empty' }),
  ];
  renderNebula(<SubjectPanel world={world({ marks })} />, {
    permissions: [...permissions],
    view: { subject: 'economy' },
  });
  expect(await screen.findByText(/^1 village is short of something/)).toBeInTheDocument();
  const [worst] = screen.getAllByRole('button', { name: /stock|well/ });
  expect(worst).toHaveTextContent('Dry');
  await userEvent.click(screen.getByRole('button', { name: /Dry/ }));
  expect(useView.getState()).toMatchObject({
    selection: { kind: 'village', id: '2' },
    target: { markId: '2' },
  });
});

it('shows fifty rows of thousands, and finds the others by name', async () => {
  useInProcessBff();
  const marks = Array.from({ length: 20_000 }, (_, i) =>
    mark({ id: `${i}`, kind: 'npc', objectType: 'player', name: `Someone ${i}`, live: true }),
  );
  renderNebula(<SubjectPanel world={world({ marks })} />, {
    permissions: [...permissions],
    view: { subject: 'npcs' },
  });
  expect(await screen.findByText(/50 of 20000/)).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(50);
  await userEvent.type(screen.getByRole('searchbox', { name: 'Filter' }), '19999');
  expect(await screen.findByRole('button', { name: /Someone 19999/ })).toBeInTheDocument();
});

it('lists herds before the many dust devils, and names what has no name by its kind', async () => {
  const marks = [
    ...Array.from({ length: 300 }, (_, i) =>
      mark({ id: `d${i}`, kind: 'storm', objectType: 'dust_devil', name: null }),
    ),
    mark({ id: 'h', kind: 'herd', objectType: 'fauna_group', name: 'Goats' }),
  ];
  renderNebula(<SubjectPanel world={world({ marks })} />, {
    view: { subject: 'nature' },
  });
  const rows = await screen.findAllByRole('listitem');
  expect(rows[0]).toHaveTextContent('Goats');
  expect(rows[1]).toHaveTextContent(/^Dust devil$/);
});

it('lists powers of every level, highest first, then the villages nobody governs', async () => {
  useInProcessBff();
  const governed = world({
    marks: [mark({ id: 'v', name: 'M0001' }), mark({ id: 'lone', name: 'Lone' })],
    hierarchy: new Hierarchy([
      { id: 'c', name: 'M0001', level: 'commune', parentId: 'f' },
      { id: 'f', name: 'ARES', level: 'federation', parentId: null },
    ]),
    communes: new Map([['v', 'c']]),
  });
  renderNebula(<SubjectPanel world={governed} />, {
    permissions: ['simulation.view', 'law.write'],
  });
  const rows = (await screen.findAllByRole('listitem')).map((r) => r.textContent);
  expect(rows).toEqual(['ARESFederation', 'M0001Commune', 'Loneungoverned']);
  await userEvent.click(screen.getByRole('button', { name: /ARES/ }));
  expect(useView.getState().selection).toEqual({ kind: 'power', id: 'f' });
});

it('tells one bar from another by its village', async () => {
  const bar = (id: string, at: [number, number, number]) =>
    mark({ id, kind: 'object', objectType: 'simple_building', name: 'Bar', at });
  renderNebula(
    <SubjectPanel
      world={world({
        marks: [
          mark({ id: 'v1', name: 'M0001', at: [1, 0, 0] }),
          mark({ id: 'v2', name: 'M0002', at: [0, 1, 0] }),
          bar('b1', [1, 0.01, 0]),
          bar('b2', [0.01, 1, 0]),
        ],
      })}
    />,
    { view: { subject: 'objects' } },
  );
  expect(await screen.findByRole('button', { name: /Bar.*M0001/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Bar.*M0002/ })).toBeInTheDocument();
});

it('tells who is in game from who is not, those in game first', async () => {
  const player = (id: string, name: string, live: boolean) =>
    mark({ id, name, kind: 'player', objectType: 'player', live });
  const marks = [
    player('1', 'Away', false),
    player('2', 'Busy', true),
    player('3', 'Here', true),
    mark({ id: '4', name: 'Miner', kind: 'npc', objectType: 'player', live: false }),
  ];
  const online = new Map([['2', 'mission'] as const, ['3', 'online'] as const]);
  renderNebula(<SubjectPanel world={world({ marks, online })} />, { view: { subject: 'players' } });
  expect(await screen.findByText('2 online, of 3 players on this world')).toBeInTheDocument();
  const rows = screen.getAllByRole('listitem').map((row) => row.textContent);
  expect(rows).toEqual(['BusyOn a mission', 'HereOnline', 'AwayOffline']);
  act(() => useView.setState({ subject: 'npcs' }));
  expect(await screen.findByRole('button', { name: /Miner.*Offline/ })).toBeInTheDocument();
});
