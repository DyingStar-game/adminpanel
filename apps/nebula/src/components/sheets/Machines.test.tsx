import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useInProcessBff } from '@/test/bff';
import { server } from '@/test/server';
import { renderNebula } from '~/test/render';
import { Machines } from './Machines';

const machine = (kind: string, broken = false) => ({
  id: `00000000-0000-4000-8000-00000000000${kind.length}`,
  villageId: '00000000-0000-4000-8000-0000000000a1',
  kind,
  broken,
});

it('breaks the chosen machine, and offers none while one is broken', async () => {
  let machines = [machine('crusher'), machine('winch')];
  let broken = '';
  useInProcessBff();
  server.use(
    http.get('*/api/events/machines', () => HttpResponse.json({ machines })),
    http.post('*/api/events/machines/:id/break', ({ params }) => {
      broken = String(params.id);
      machines = [machine('crusher', true), machine('winch')];
      return new HttpResponse(null, { status: 201 });
    }),
  );
  renderNebula(<Machines village="v" />, { permissions: ['events.view', 'events.plan'] });
  expect(await screen.findByText('winch')).toBeInTheDocument();
  const [first] = screen.getAllByRole('button', { name: 'Break it down' });
  await userEvent.click(first as HTMLElement);
  await userEvent.click(screen.getByRole('button', { name: 'Yes, break it' }));
  expect(await screen.findByText('Broken down')).toBeInTheDocument();
  expect(broken).toBe(machine('crusher').id);
  expect(screen.queryByRole('button', { name: 'Break it down' })).not.toBeInTheDocument();
});
