import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { directionOf } from '@dyingstar-admin/schemas';
import { useView } from '~/stores/view';
import { body, fakeContext, mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { UniverseCanvas } from './UniverseCanvas';

let texts: string[];
beforeEach(() => {
  const fake = fakeContext();
  texts = fake.texts;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fake.context as never);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(800);
  Element.prototype.setPointerCapture ??= () => {};
});
afterEach(() => vi.restoreAllMocks());

const planet = body();
const canvas = (over: object = {}) => (
  <UniverseCanvas
    bodies={[body({ id: 'star', name: 'Tarsis', star: true, position: [0, 0, 0] }), planet]}
    body={undefined}
    world={world({ marks: [mark({ name: 'M0001', at: directionOf(10, 20) })] })}
    eventful={null}
    alerts={new Map()}
    running={false}
    onDestination={vi.fn()}
    {...over}
  />
);
const click = (element: Element, x: number, y: number) => {
  fireEvent.pointerDown(element, { clientX: x, clientY: y, button: 0, pointerId: 1 });
  fireEvent.pointerUp(element, { clientX: x, clientY: y, button: 0, pointerId: 1 });
};

it('draws the system with the name of its worlds', async () => {
  renderNebula(canvas());
  await waitFor(() => expect(texts).toContain('Sandbox'));
  expect(screen.getByRole('application', { name: 'System' })).toBeInTheDocument();
});

it('draws a body, and picks the village under the pointer', async () => {
  renderNebula(canvas({ body: planet }), { view: { bodyId: 'planet' } });
  // The first look goes to the villages: the only one is in the middle.
  await waitFor(() => expect(texts).toContain('M0001'), { timeout: 3000 });
  await waitFor(() => {
    click(screen.getByRole('application', { name: 'Sandbox' }), 500, 400);
    expect(useView.getState().selection).toEqual({ kind: 'village', id: 'a' });
  });
});

it('gives the place picked to the NPC that waits for one', async () => {
  const onDestination = vi.fn();
  renderNebula(canvas({ body: planet, onDestination }), {
    view: { bodyId: 'planet', sending: { id: 'n', name: 'Adele' } },
  });
  await waitFor(() => {
    click(screen.getByRole('application', { name: 'Sandbox' }), 500, 400);
    expect(onDestination).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
  });
  expect(useView.getState().selection).toBeNull();
});

it('takes a click on the ground as the middle of the zone being drawn', async () => {
  const drawing = { id: null, name: '', at: null, radiusM: 30 };
  renderNebula(canvas({ body: planet }), { view: { bodyId: 'planet', drawing } });
  await waitFor(() => {
    click(screen.getByRole('application', { name: 'Sandbox' }), 500, 400);
    expect(useView.getState().drawing?.at).toHaveLength(3);
  });
  // The village under the pointer is not picked meanwhile.
  expect(useView.getState().selection).toBeNull();
});

it('takes it as the place of what is being placed too', async () => {
  const placing = { act: 'new', of: null, name: '', at: null, turn: 0, lift: 0 } as const;
  renderNebula(canvas({ body: planet }), { view: { bodyId: 'planet', placing } });
  await waitFor(() => {
    click(screen.getByRole('application', { name: 'Sandbox' }), 500, 400);
    expect(useView.getState().placing?.at).toHaveLength(3);
  });
});
