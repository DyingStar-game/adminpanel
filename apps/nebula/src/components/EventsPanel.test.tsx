import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Eventful } from '~/hooks/useEvents';
import { BREAKDOWN, CONVOY, eventful, happening, INSPECTION } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { useView } from '~/stores/view';
import { EventsPanel } from './EventsPanel';

const HOUR = 3600;
const events = [
  happening({ id: '1', kind: BREAKDOWN, subject: { en: 'lift', fr: 'ascenseur' } }),
  happening({ id: '2', villageId: 'b', village: 'M0002', from: 9 * HOUR, to: 20 * HOUR }),
  happening({ id: '3', kind: CONVOY, village: 'M0003', from: 200 * HOUR, to: 201 * HOUR }),
];
const view = { subject: 'economy', layers: { economy: 'events' } } as const;
const show = (over: Partial<Eventful>) =>
  renderNebula(<EventsPanel eventful={eventful(over)} />, { view });

it('tells now from later, looks further on demand, and leads to the village', async () => {
  show({ events, now: HOUR, failed: false });
  expect(await screen.findByRole('status')).toHaveTextContent('Right now: Breakdown × 1.');
  expect(screen.getByRole('button', { name: /M0001.*Breakdown: lift/ })).toBeInTheDocument();
  expect(screen.queryByText('M0003')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '14 days' }));
  expect(screen.getByText('M0003')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Security' }));
  expect(screen.queryByText('M0003')).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Right now: Breakdown × 1.');
  await userEvent.click(screen.getByRole('button', { name: /M0002/ }));
  expect(useView.getState()).toMatchObject({
    selection: { kind: 'village', id: 'b' },
    eventFamily: 'security',
  });
  await userEvent.click(screen.getByRole('button', { name: 'Close the events' }));
  expect(useView.getState().layers.economy).toBeNull();
});

it('says when nothing happens, and when it does not know', async () => {
  show({ events: [], now: HOUR, failed: false });
  expect(await screen.findByText(/Nothing happens/)).toBeInTheDocument();
  show({ events: [], now: HOUR, failed: true });
  expect(await screen.findByText(/does not answer/)).toBeInTheDocument();
});

it('finds a village or an event by name, and tells the main kinds only when there are many', async () => {
  const many = Array.from({ length: 12 }, (_, i) =>
    happening({
      id: `${i}`,
      village: `V${i}`,
      kind: { ...INSPECTION, id: `k${i}`, name: { en: `Kind ${i}`, fr: '' } },
    }),
  );
  show({ events: many, now: HOUR, failed: false });
  expect(await screen.findByRole('status')).toHaveTextContent(/Kind 2 × 1, 9 other kinds/);
  await userEvent.type(screen.getByRole('searchbox'), 'kind 7');
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByRole('button', { name: /V7/ })).toBeInTheDocument();
});

it('opens the scenarios, and comes back', async () => {
  show({ events, now: HOUR });
  await userEvent.click(await screen.findByRole('button', { name: 'Scenarios' }));
  expect(await screen.findByRole('heading', { name: 'Scenarios' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Events' }));
  expect(screen.getByText('M0001')).toBeInTheDocument();
});
