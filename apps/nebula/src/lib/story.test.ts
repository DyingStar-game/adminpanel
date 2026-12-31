import { expect, it } from 'vitest';
import { storyOf, type PlayerRecord } from './story';

const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T00:00:00.000Z`;

it('tells each thing once, whichever register keeps it, the newest first', () => {
  const record = {
    sanctions: [{ id: 1, createdAt: at(4) }],
    reports: [{ id: 1, createdAt: at(2) }],
    reputationEvents: [{ id: 1, createdAt: at(3) }],
    activity: [
      { id: 1, type: 'sanction_received', createdAt: at(4) },
      { id: 2, type: 'report_resolved', createdAt: at(4) },
      { id: 3, type: 'report_filed', createdAt: at(5) },
      { id: 4, type: 'cave_found', createdAt: at(1) },
    ],
  } as unknown as PlayerRecord;
  const story = storyOf(record);
  expect(story.map((e) => e.id)).toEqual(['a3', 's1', 'p1', 'r1', 'a4']);
  expect(story.at(-1)).toMatchObject({ kind: 'activity', known: null });
});
