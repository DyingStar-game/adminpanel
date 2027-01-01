import { z } from 'zod';

/** What the panel finds of each service it may talk to (`GET /api/diagnostics`). */
export const DiagnosticsSchema = z.object({
  services: z.array(
    z.object({
      name: z.string(),
      state: z.enum(['unset', 'unreachable', 'ok']),
      /** Routes the panel expects that this version of the service has not. */
      missing: z.array(z.string()),
    }),
  ),
});
export type DiagnosticsResponse = z.infer<typeof DiagnosticsSchema>;
