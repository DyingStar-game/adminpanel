import type { ComponentProps } from 'react';
import { Link, type LinkProps } from '@tanstack/react-router';
import type { Tool } from '~/lib/subjects';

/** Opens a screen of the panel over the map. */
export function ToolLink({
  tool,
  bodyId,
  ...props
}: Omit<ComponentProps<'a'>, 'href'> & {
  tool: Tool;
  bodyId: string | undefined;
}) {
  // The routes and searches are checked against the route tree by `parity.test.ts`.
  const link = {
    to: tool.to,
    ...(tool.ofBody ? { params: { uuid: bodyId ?? '' } } : {}),
    search: tool.search?.(bodyId) ?? {},
  } as LinkProps;
  return <Link {...link} {...props} />;
}
