import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { SUBJECTS } from '~/lib/subjects';
import { renderNebula } from '~/test/render';
import { ToolLink } from './ToolLink';

const tool = (label: string) => {
  const found = SUBJECTS.flatMap((s) => s.tools).find((t) => t.label === label);
  if (!found) throw new Error(`No tool ${label}`);
  return found;
};

it('leads to the screen, on the body one looks at', async () => {
  renderNebula(
    <>
      <ToolLink tool={tool('tools.build')} bodyId="planet">
        build
      </ToolLink>
      <ToolLink tool={tool('tools.prices')} bodyId="planet">
        prices
      </ToolLink>
    </>,
  );
  expect(await screen.findByRole('link', { name: 'build' })).toHaveAttribute(
    'href',
    expect.stringContaining('/map/planet'),
  );
  expect(screen.getByRole('link', { name: 'prices' })).toHaveAttribute(
    'href',
    expect.stringContaining('/simulation'),
  );
});
