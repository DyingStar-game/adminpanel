import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { Toaster } from '@/components/ui/sonner';
import { apiSend } from '@/lib/api';
import { server } from '@/test/server';
import { seen, useTeam } from '~/stores/team';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { change, useTeamOf } from '~/test/team';
import { useTeamwork } from './useTeam';

function Mounted() {
  useTeamwork();
  return <Toaster theme="dark" />;
}
const LIVE = { queryKey: ['team', 'live'] };

it('tells what a colleague changed, from where one started', async () => {
  const { asked, now } = useTeamOf();
  const { queryClient } = renderNebula(<Mounted />);
  await waitFor(() => expect(seen).toEqual({ last: '7', opened: '7' }));
  Object.assign(now, { last: '8', news: [change()] });
  await act(() => queryClient.invalidateQueries(LIVE));
  expect(await screen.findByText(/^ada /)).toBeInTheDocument();
  expect(asked.at(-1)).toMatchObject({ after: '7' });
  // What was open before is not seen as it is now; what is opened next is.
  expect(seen).toEqual({ last: '8', opened: '7' });
  act(() => useView.getState().select({ kind: 'village', id: 'v1' }));
  expect(seen.opened).toBe('8');
});

it('says up to where one had seen, and lets one go on once told', async () => {
  useTeamOf();
  renderNebula(<Mounted />);
  await waitFor(() => expect(seen.opened).toBe('7'));
  const said: (string | null)[] = [];
  server.use(
    http.put('*/api/thing', ({ request }) => {
      said.push(request.headers.get('x-seen-change'));
      const body = { error: 'CHANGED_MEANWHILE', message: 'No', details: { change: change() } };
      return said.length > 1 ? HttpResponse.json({}) : HttpResponse.json(body, { status: 409 });
    }),
  );
  await expect(apiSend('PUT', '/api/thing')).rejects.toThrow('No');
  expect(await screen.findByText(/Have a look, then try again/)).toBeInTheDocument();
  await apiSend('PUT', '/api/thing');
  expect(said).toEqual(['7', '8']);
});

it('follows the view of a colleague, until they leave', async () => {
  const { now } = useTeamOf();
  const { queryClient } = renderNebula(<Mounted />);
  act(() => useTeam.getState().follow('ada'));
  await waitFor(() => expect(useView.getState().bodyId).toBe('planet'));
  expect(useView.getState()).toMatchObject({
    subject: 'npcs',
    selection: { kind: 'village', id: 'v1' },
    target: { metresPerPixel: 3 },
  });
  Object.assign(now, { people: [] });
  await act(() => queryClient.invalidateQueries(LIVE));
  await waitFor(() => expect(useTeam.getState().following).toBeNull());
});
