import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { server } from '@/test/server';
import { CONVOY, eventful, eventKind, happening, mark, planOf } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { VillageEvents } from './VillageEvents';

const village = mark({ id: 'a', name: 'M0001' });
const show = (events: ReturnType<typeof happening>[], permissions: ['events.plan'] | [] = []) =>
  renderNebula(<VillageEvents mark={village} eventful={eventful({ events })} />, {
    permissions,
  });

const kind = eventKind('Visit', { plan: planOf() });

it('shows the next few events of its village only, and all those people planned', async () => {
  show([
    ...Array.from({ length: 6 }, (_, i) => happening({ id: `${i}`, from: 9999, to: 99999 })),
    happening({ id: 'p', from: 99999, planned: 'p' }),
    happening({ id: 'other', villageId: 'b', kind: CONVOY }),
  ]);
  expect(await screen.findAllByText('Inspection')).toHaveLength(4);
  expect(screen.getByText('Inspection · planned')).toBeInTheDocument();
  expect(screen.queryByText('Convoy')).not.toBeInTheDocument();
  // Who may only look is offered nothing.
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('calls off what was planned and has not begun', async () => {
  let gone = '';
  server.use(
    http.delete('*/api/events/:id', ({ params }) => {
      gone = String(params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  show(
    [
      happening({ id: '1', kind, from: 9999, to: 99999, planned: 'p1' }),
      happening({ id: '2', kind, from: -10, to: 99999, planned: 'p2' }),
    ],
    ['events.plan'],
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Call it off' }));
  expect(gone).toBe('');
  await userEvent.click(screen.getByRole('button', { name: 'Yes, call it off' }));
  await expect.poll(() => gone).toBe('p1');
});

it('stops a scenario played there as a whole, when one may plan what is left of it', async () => {
  let stopped = '';
  server.use(
    http.delete('*/api/events/runs/:id', ({ params }) => {
      stopped = String(params.id);
      return HttpResponse.json({ error: 'EVENT_BEGUN', message: '' }, { status: 409 });
    }),
  );
  const run = { id: 'r1', name: 'Clampdown' };
  const costly = eventKind('Costly', { plan: planOf({ allowed: false }) });
  show(
    [
      happening({ id: '1', kind, from: 9999, planned: 'p1', run }),
      happening({ id: '2', kind, from: 99999, planned: 'p2', run }),
      happening({
        id: '3',
        kind: costly,
        from: 99999,
        planned: 'p3',
        run: { id: 'r2', name: 'X' },
      }),
    ],
    ['events.plan'],
  );
  expect(await screen.findAllByText('Visit · Clampdown')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Call it off' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Stop “X”' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Stop “Clampdown”' }));
  await userEvent.click(screen.getByRole('button', { name: 'Yes, stop' }));
  expect(await screen.findByText(/The simulator refuses/)).toBeInTheDocument();
  expect(stopped).toBe('r1');
});

it('stops one under way when the simulator can undo it, and says so of the others', async () => {
  let gone = '';
  server.use(
    http.delete('*/api/events/:id', ({ params }) => {
      gone = String(params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const visit = eventKind('Visit', { plan: planOf({ stoppable: true }) });
  show(
    [
      happening({ id: '1', kind: visit, from: -10, to: 99999, planned: 'p1' }),
      happening({ id: '2', kind, from: -10, to: 99999, planned: 'p2' }),
    ],
    ['events.plan'],
  );
  expect(await screen.findAllByText(/it cannot be stopped yet/)).toHaveLength(1);
  await userEvent.click(screen.getByRole('button', { name: 'Stop it' }));
  await userEvent.click(screen.getByRole('button', { name: 'Yes, stop it' }));
  await expect.poll(() => gone).toBe('p1');
});
