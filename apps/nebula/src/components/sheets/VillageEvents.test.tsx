import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { server } from '@/test/server';
import { body, CONVOY, eventful, eventKind, happening, mark } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { VillageEvents } from './VillageEvents';

const village = mark({ id: 'a', name: 'M0001' });
const show = (events: ReturnType<typeof happening>[], permissions: ['events.plan'] | [] = []) =>
  renderNebula(<VillageEvents mark={village} body={body()} eventful={eventful({ events })} />, {
    permissions,
  });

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
  const kind = eventKind('Visit', {
    plan: {
      allowed: true,
      ahead: 0,
      apart: 0,
      farthest: 9e6,
      villageHour: null,
      effect: { en: 'They come.', fr: '' },
    },
  });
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
