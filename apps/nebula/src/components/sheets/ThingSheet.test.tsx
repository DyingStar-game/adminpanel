import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { directionOf } from '@dyingstar-admin/schemas';
import { useInProcessBff } from '@/test/bff';
import { body, mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { ThingSheet } from './ThingSheet';

const there = world({
  marks: [
    mark({ id: 'v', name: 'M0001', at: directionOf(0, 0) }),
    mark({
      id: 'h',
      kind: 'herd',
      objectType: 'fauna_group',
      name: 'Goats',
      at: directionOf(0, 0.1),
    }),
  ],
});
const sheet = <ThingSheet body={body()} world={there} sun={[1, 0, 0]} />;

it('says where a thing stands: by which village, by day', async () => {
  useInProcessBff();
  renderNebula(sheet, { view: { selection: { kind: 'herd', id: 'h' } } });
  expect(await screen.findByRole('region', { name: 'Goats' })).toHaveTextContent(
    /km from M0001 · Day · 0.000°, 0.100°/,
  );
});

it('shows nothing for a thing that is gone', async () => {
  const { container } = renderNebula(sheet, { view: { selection: { kind: 'herd', id: 'gone' } } });
  await Promise.resolve();
  expect(container.querySelector('section')).toBeNull();
});
