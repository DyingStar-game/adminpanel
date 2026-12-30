import { expect, it } from 'vitest';
import type { V } from '@dyingstar-admin/schemas';
import { createProjection } from '~/lib/camera';
import { fakeContext } from '~/test/fixtures';
import { hitAt } from './drawBody';
import { drawTeam } from './drawTeam';

const view = { width: 800, height: 600 };
const projection = createProjection({ lat: 0, lon: 0, metresPerPixel: 20 }, view, 6e6);
const behind = projection.center.map((v) => -v) as V;

it('draws the colleagues and the notes in view; a note can be picked', () => {
  const { context, texts } = fakeContext();
  const person = { user: 'ada', initials: 'AL', color: '#fff', at: projection.center };
  const hits = drawTeam(
    context,
    view,
    projection,
    {
      people: [person, { ...person, initials: 'XX', at: behind }],
      notes: [
        { id: 'here', at: projection.center },
        { id: 'behind', at: behind },
      ],
      noting: null,
    },
    undefined,
  );
  expect(texts).toEqual(['AL']);
  expect(hits.map((h) => h.id)).toEqual(['here']);
  const [note] = hits;
  expect(hitAt(hits, note?.x ?? 0, note?.y ?? 0)).toMatchObject({ kind: 'note', id: 'here' });
});
