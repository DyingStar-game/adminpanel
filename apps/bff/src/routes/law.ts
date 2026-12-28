import { Hono, type Context } from 'hono';
import {
  zGetApiAdminLawsByIdPath,
  zGetApiAdminLawsQuery,
  zGetApiAdminOffencesQuery,
  zGetApiAdminAuthorizationsQuery,
  zPatchApiAdminLawsByIdBody,
  zPostApiAdminLawsBody,
  zPostApiAdminLawsPreviewBody,
  zPostApiAdminLawsReviewBody,
  zPatchApiAdminZonesByIdBody,
  zPostApiAdminZonesBody,
  zPostApiAdminAuthorizationsBody,
} from '@dyingstar-admin/contracts/law';
import { requirePermission, type SessionContext } from '../auth/auth';
import type { LawClient } from '../clients/law';
import { fromQuery, validate } from '../lib/validate';

/**
 * The Laws section (ADR 0034): the `law` service's Admin API, with the person's token.
 *
 * `law.write` opens the section and writes laws on trial (checked where it is mounted);
 * `law.enforce` pardons and handles authorizations. Whether a law is, or would be, in force is known to
 * `law` alone: it refuses a narrator there (403), the panel does not guess.
 */
export function lawRoutes(law: LawClient) {
  const token = (c: Context) => ({
    token: (c.var as SessionContext['Variables']).session?.tokens.accessToken,
    language: c.req.header('Accept-Language'),
  });
  const lead = requirePermission('law.enforce');
  const path = validate('param', zGetApiAdminLawsByIdPath);
  return new Hono<SessionContext>()
    .get('/catalogue', async (c) => c.json(await law.catalogue(token(c))))
    .get('/jurisdictions', async (c) => c.json(await law.jurisdictions(token(c))))
    .get('/powers', async (c) => c.json(await law.powers(token(c))))
    .get('/zones', async (c) => c.json(await law.zones(token(c))))
    .post('/zones', validate('json', zPostApiAdminZonesBody), async (c) =>
      c.json(await law.drawZone(token(c), c.req.valid('json')), 201),
    )
    .patch('/zones/:id', path, validate('json', zPatchApiAdminZonesByIdBody), async (c) =>
      c.json(await law.moveZone(token(c), c.req.valid('param').id, c.req.valid('json'))),
    )
    .delete('/zones/:id', path, async (c) => {
      await law.removeZone(token(c), c.req.valid('param').id);
      return c.body(null, 204);
    })
    .get('/laws/findings', async (c) => c.json(await law.findings(token(c))))
    .get('/laws', validate('query', fromQuery(zGetApiAdminLawsQuery)), async (c) =>
      c.json(await law.laws(token(c), c.req.valid('query'))),
    )
    .post('/laws', validate('json', zPostApiAdminLawsBody), async (c) =>
      c.json(await law.create(token(c), c.req.valid('json')), 201),
    )
    .post('/laws/preview', validate('json', zPostApiAdminLawsPreviewBody), async (c) =>
      c.json(await law.preview(token(c), c.req.valid('json'))),
    )
    .post('/laws/review', validate('json', zPostApiAdminLawsReviewBody), async (c) =>
      c.json(await law.review(token(c), c.req.valid('json'))),
    )
    .get('/laws/:id', path, async (c) => c.json(await law.law(token(c), c.req.valid('param').id)))
    .patch('/laws/:id', path, validate('json', zPatchApiAdminLawsByIdBody), async (c) =>
      c.json(await law.amend(token(c), c.req.valid('param').id, c.req.valid('json'))),
    )
    .post('/laws/:id/repeal', path, async (c) =>
      c.json(await law.repeal(token(c), c.req.valid('param').id)),
    )
    .get('/offences', validate('query', fromQuery(zGetApiAdminOffencesQuery)), async (c) =>
      c.json(await law.offences(token(c), c.req.valid('query'))),
    )
    .post('/offences/:id/pardon', lead, path, async (c) =>
      c.json(await law.pardon(token(c), c.req.valid('param').id)),
    )
    .get(
      '/authorizations',
      validate('query', fromQuery(zGetApiAdminAuthorizationsQuery)),
      async (c) => c.json(await law.authorizations(token(c), c.req.valid('query'))),
    )
    .post('/authorizations', lead, validate('json', zPostApiAdminAuthorizationsBody), async (c) =>
      c.json(await law.grant(token(c), c.req.valid('json')), 201),
    )
    .post('/authorizations/:id/revoke', lead, path, async (c) =>
      c.json(await law.revoke(token(c), c.req.valid('param').id)),
    );
}
