import { expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useMachineMarks } from './useMachineMarks';

const item = (uuid: string, x: number, y: number) => ({
  object_uuid: uuid,
  object_type: 'crusher',
  object_data: { position: { x, y, z: 0 } },
});

vi.mock('./useMachines', () => {
  const machines = [
    { id: 'm1', villageId: 'v', kind: 'crusher', broken: true },
    { id: 'far', villageId: 'other', kind: 'crusher', broken: false },
  ];
  return { useMachines: () => machines };
});
vi.mock('@/hooks/queries', () => ({
  queryKeys: {
    item: (id: string) => ['item', id],
    ancestors: (id: string) => ['ancestors', id],
  },
  fetchItem: () => Promise.resolve(item('m1', 0, 2)),
}));
// In a building 100 m up the planet's first axis.
vi.mock('@/lib/api', () => ({
  apiGet: () => Promise.resolve({ ancestors: [item('planet', 0, 0), item('hall', 100, 0)] }),
}));

it('places the machines of the near villages through the buildings that hold them', async () => {
  const client = new QueryClient();
  const villages = ['v'];
  const { result } = renderHook(() => useMachineMarks('planet', villages), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await waitFor(() => expect(result.current).toHaveLength(1));
  const [mark] = result.current;
  expect(mark).toMatchObject({ id: 'm1', name: 'Crusher', machine: { broken: true } });
  expect(mark?.at[0]).toBeCloseTo(100 / Math.hypot(100, 2), 5);
});
