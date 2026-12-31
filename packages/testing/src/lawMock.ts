import { http, HttpResponse } from 'msw';
import type { z } from 'zod';
import {
  zLawAmendment,
  zNewLaw,
  zPostApiAdminLawsPreviewBody,
  zPostApiAdminLawsReviewBody,
  zPatchApiAdminZonesByIdBody,
  zPostApiAdminZonesBody,
  zPostApiAdminAuthorizationsBody,
  type Figures,
  type Jurisdiction,
  type Law,
  type LawCatalogue,
  type LawCondition,
  type LawFinding,
  type LawPower,
  type LawZone,
  type Offence,
  type Authorization,
} from '@dyingstar-admin/contracts/law';
import { organisationIds, socialIds } from './socialMock';
import { simulationIds } from './universesimulatorMock';

/** Base URL used by tests for the mocked `law` service (ADR 0034). */
export const LAW_URL = 'http://law.test';

export const lawIds = {
  /** In force: parking in the depot. */
  parking: '1a300000-0000-4000-8000-000000000001',
  /** On trial: damage, the repair paid by who did it. */
  damage: '1a300000-0000-4000-8000-000000000002',
  /** The version of the parking law before this one, under the same line. */
  parkingBefore: '1a300000-0000-4000-8000-000000000003',
  parkingLine: '1a300000-0000-4000-8000-0000000000f1',
  damageLine: '1a300000-0000-4000-8000-0000000000f2',
  offence: '1a300000-0000-4000-8000-000000000011',
  observed: '1a300000-0000-4000-8000-000000000012',
  authorization: '1a300000-0000-4000-8000-000000000021',
  square: '1a300000-0000-4000-8000-000000000041',
  depot: '1a300000-0000-4000-8000-000000000042',
  country: '1a300000-0000-4000-8000-000000000031',
  commune: '1a300000-0000-4000-8000-000000000032',
} as const;

const AUTHOR = '1a300000-0000-4000-8000-0000000000aa';
const label = (en: string, fr: string) => ({ en, fr });

const where = {
  zone: { type: 'text', label: label('Zone', 'Zone'), zones: true, suggestions: ['depot'] },
  hour: { type: 'number', label: label('Local hour (0-24)', 'Heure locale (0-24)'), unit: 'h' },
  alarm: {
    type: 'text',
    label: label('Storm alarm', 'Alarme de tempête'),
    choices: ['off', 'warning', 'during'],
  },
} as const;
const vehicle = {
  type: 'text',
  label: label('Vehicle type', 'Type de véhicule'),
  suggestions: ['truck', 'spaceship'],
} as const;
const owner = {
  type: 'text',
  label: label('Whose vehicle (its plate)', 'À qui est le véhicule (sa plaque)'),
  choices: ['self', 'other', 'nobody'],
} as const;
const kg = { type: 'number', label: label('Weight', 'Poids'), unit: 'kg' } as const;

/** About who acts, whatever the act. */
const player = {
  balance: {
    type: 'number',
    label: label('Their account', 'Son compte'),
    unit: 'credits',
    min: 0,
    about: 'player',
  },
  member: {
    type: 'text',
    label: label('Belongs to this power', 'Appartient à ce pouvoir'),
    choices: ['yes', 'no'],
    about: 'player',
  },
  unpaid: {
    type: 'number',
    label: label('Their unpaid fines (30 days)', 'Ses amendes impayées (30 jours)'),
    unit: 'credits',
    min: 0,
    about: 'player',
  },
} as const;

/** `law`'s catalogue (`src/catalogue.ts`), read 2026-12-27. */
export const createLawCatalogue = (): LawCatalogue =>
  structuredClone({
    acts: {
      damage: {
        label: label('Damaging something', 'Dégrader un objet'),
        lasts: false,
        common: false,
        attributes: {
          cost: {
            type: 'number',
            label: label('Cost of the repair', 'Coût de la réparation'),
            unit: 'credits',
          },
          object: {
            type: 'text',
            label: label('Damaged object', 'Objet dégradé'),
            suggestions: ['truck', 'crate'],
          },
          ...player,
        },
      },
      parking: {
        label: label('Leaving a vehicle', 'Laisser un véhicule'),
        lasts: true,
        common: false,
        attributes: { ...where, vehicle, owner, ...player },
      },
      driving: {
        label: label('Driving', 'Conduire'),
        lasts: true,
        common: true,
        attributes: {
          ...where,
          vehicle,
          owner,
          speed: { type: 'number', label: label('Speed', 'Vitesse'), unit: 'km/h' },
          lights: {
            type: 'text',
            label: label('Headlights on', 'Phares allumés'),
            choices: ['yes', 'no'],
          },
          load: {
            type: 'number',
            label: label('Load, of the allowed payload', 'Charge, sur la charge permise'),
            unit: '%',
          },
          ...player,
        },
      },
      presence: {
        label: label('Being there', 'Être présent'),
        lasts: true,
        common: true,
        attributes: {
          ...where,
          on_foot: { type: 'text', label: label('On foot', 'À pied'), choices: ['yes', 'no'] },
          ...player,
        },
      },
      theft: {
        label: label('Stealing goods', 'Voler une marchandise'),
        lasts: true,
        common: false,
        attributes: { ...where, kg, ...player },
      },
      handling: {
        label: label('Selling goods that are not theirs', 'Écouler une marchandise'),
        lasts: false,
        common: false,
        attributes: { ...where, kg, ...player },
      },
      intrusion: {
        label: label('Using the things of somebody’s home', 'Fouiller chez quelqu’un'),
        lasts: false,
        common: false,
        attributes: { ...where, ...player },
      },
      return: {
        label: label('Bringing back lost goods', 'Rapporter une marchandise perdue'),
        lasts: false,
        common: false,
        good: true,
        attributes: {
          ...where,
          kg,
          state: {
            type: 'text',
            label: label('It was', 'Elle était'),
            choices: ['stolen', 'abandoned'],
          },
          ...player,
        },
      },
    },
    detections: [
      { code: 'auto', active: true },
      { code: 'guard', active: false },
    ],
    standingDomains: ['delivery', 'transport', 'mining', 'exploration', 'divers'],
    maxFine: 100_000,
    languages: ['en', 'fr'],
    subjects: ['player', 'npc'],
  } as unknown as LawCatalogue);

export interface LawDataset {
  laws: Law[];
  offences: Offence[];
  authorizations: Authorization[];
  jurisdictions: Jurisdiction[];
  powers: LawPower[];
  zones: { items: LawZone[]; places: { placeId: string; radiusM: number }[] };
  /** What a law being written is told. */
  review: LawFinding[];
  /** What the laws that stand are told, by law. */
  findings: { lawId: string; findings: LawFinding[] }[];
  figures: Record<string, Figures[]>;
}

export function createLawDataset(): LawDataset {
  const parking: Law = {
    id: lawIds.parking,
    lineId: lawIds.parkingLine,
    version: 2,
    authorityId: simulationIds.ares,
    act: 'parking',
    subjects: ['player'],
    scope: { type: 'all' },
    conditions: [{ attribute: 'zone', op: 'one_of', values: ['depot'] }],
    exemptions: [{ type: 'authorization', code: 'depot-parking' }],
    detections: ['auto'],
    graceMinutes: 10,
    steps: [
      [{ type: 'warning' }],
      [
        { type: 'fine', amount: 200 },
        { type: 'standing', domain: 'transport', points: 2 },
      ],
    ],
    memoryDays: 30,
    enforced: true,
    title: label('Keep the depot clear', 'Dépôt dégagé'),
    description: label('No vehicle left in the depot.', 'Aucun véhicule laissé dans le dépôt.'),
    startsAt: '2026-12-01T00:00:00.000Z',
    endsAt: null,
    supersededBy: null,
    createdBy: AUTHOR,
    createdAt: '2026-12-01T00:00:00.000Z',
    repealedBy: null,
  };
  const offence: Offence = {
    id: lawIds.offence,
    lawId: lawIds.parking,
    act: 'parking',
    placeId: simulationIds.m0002,
    occurredAt: '2026-12-20T10:00:00.000Z',
    dueAt: '2026-12-20T10:10:00.000Z',
    status: 'settled',
    repeat: 2,
    fineDue: 200,
    fineDebited: 150,
    rewardDue: 0,
    rewardPaid: null,
    standingLost: { transport: 2, divers: 1 },
    key: 'parking:1',
    lineId: lawIds.parkingLine,
    authorityId: simulationIds.ares,
    placeName: 'M0002',
    playerId: socialIds.griefer,
    detection: 'auto',
    objectId: null,
    measures: { hour: 1.92, zone: 'depot', alarm: 'none', vehicle: 'truck' },
    enforced: true,
    sanctions: [{ type: 'fine', amount: 200 }],
    finePlanned: 150,
    claimedUntil: null,
    closedAt: '2026-12-20T10:10:05.000Z',
    pardonedBy: null,
    createdAt: '2026-12-20T10:00:00.000Z',
    lawTitle: parking.title,
  };
  const damageTitle = label('You break it, you pay for it', 'Qui casse paie');
  return {
    laws: [
      parking,
      {
        ...parking,
        id: lawIds.damage,
        lineId: lawIds.damageLine,
        version: 1,
        act: 'damage',
        scope: { type: 'only', ids: [simulationIds.m0002] },
        conditions: [],
        exemptions: [],
        graceMinutes: 0,
        steps: [[{ type: 'fine', amount: 0, per: { attribute: 'cost', rate: 1, above: 0 } }]],
        enforced: false,
        title: damageTitle,
        description: label('Repairs are paid.', 'Les réparations se paient.'),
      },
      {
        ...parking,
        id: lawIds.parkingBefore,
        version: 1,
        steps: [[{ type: 'warning' }]],
        startsAt: '2026-11-01T00:00:00.000Z',
        endsAt: '2026-12-01T00:00:00.000Z',
        createdAt: '2026-11-01T00:00:00.000Z',
        supersededBy: lawIds.parking,
      },
    ],
    offences: [
      offence,
      {
        ...offence,
        id: lawIds.observed,
        lawId: lawIds.damage,
        lineId: lawIds.damageLine,
        act: 'damage',
        status: 'observed',
        enforced: false,
        repeat: 1,
        fineDue: 340,
        fineDebited: null,
        finePlanned: null,
        standingLost: null,
        key: 'damage:1',
        measures: { cost: 340, object: 'truck' },
        lawTitle: damageTitle,
      },
    ],
    authorizations: [
      {
        id: lawIds.authorization,
        authorityId: simulationIds.ares,
        code: 'depot-parking',
        holderType: 'corporation',
        holderId: organisationIds.logistics,
        holderName: null,
        note: 'Night deliveries',
        startsAt: '2026-12-01T00:00:00.000Z',
        endsAt: null,
        createdBy: AUTHOR,
        createdAt: '2026-12-01T00:00:00.000Z',
        revokedBy: null,
      },
    ],
    jurisdictions: [
      { placeId: simulationIds.c0001, name: 'C0001' },
      { placeId: simulationIds.m0002, name: 'M0002' },
    ].map((place) => ({
      ...place,
      authorityId: simulationIds.ares,
      authorityName: 'ARES',
      localId: place.placeId === simulationIds.m0002 ? lawIds.commune : null,
      over: [
        ...(place.placeId === simulationIds.m0002 ? [lawIds.commune, lawIds.country] : []),
        simulationIds.ares,
      ],
      updatedAt: '2026-12-01T00:00:00.000Z',
    })),
    powers: [
      {
        id: simulationIds.ares,
        name: 'ARES',
        level: 'federation',
        parentId: null,
        places: 2,
      },
      {
        id: lawIds.country,
        name: 'Tarsis',
        level: 'country',
        parentId: simulationIds.ares,
        places: 1,
      },
      {
        id: lawIds.commune,
        name: 'M0002 (commune)',
        level: 'commune',
        parentId: lawIds.country,
        places: 1,
      },
    ],
    zones: {
      items: [
        {
          id: lawIds.square,
          code: `poi:${lawIds.square}`,
          name: 'Market square',
          placeId: simulationIds.m0002,
          ownerId: simulationIds.ares,
          eastM: 120,
          northM: -40,
          radiusM: 60,
          drawn: true,
        },
        {
          id: lawIds.depot,
          code: `poi:${lawIds.depot}`,
          name: 'M0002 — cargo_depot',
          placeId: simulationIds.m0002,
          ownerId: simulationIds.ares,
          eastM: 0,
          northM: 65,
          radiusM: 40,
          drawn: false,
        },
      ],
      places: [{ placeId: simulationIds.m0002, radiusM: 1000 }],
    },
    review: [],
    findings: [
      {
        lawId: lawIds.parking,
        findings: [{ code: 'milder_repeat', severity: 'warning', path: 'steps.1' }],
      },
    ],
    figures: {
      [lawIds.parkingLine]: [
        {
          status: 'settled',
          enforced: true,
          offences: 4,
          players: 3,
          fineDue: 800,
          fineDebited: 700,
        },
        { status: 'dropped', enforced: true, offences: 6, players: 5, fineDue: 0, fineDebited: 0 },
      ],
    },
  };
}

const refuse = (status: number, error: string, message: string) =>
  HttpResponse.json({ error, message, status }, { status });

type Preview = z.infer<typeof zPostApiAdminLawsPreviewBody>;
const meets = (condition: LawCondition, measures: Preview['measures']): boolean => {
  if ('of' in condition) {
    const met = condition.of.map((c) => meets(c, measures));
    if (condition.op === 'all') return met.every(Boolean);
    return met.some(Boolean) === (condition.op === 'any');
  }
  const numberOf = (v: number | { attribute: string; times?: number; plus?: number }) =>
    typeof v === 'number' ? v : Number(measures[v.attribute]) * (v.times ?? 1) + (v.plus ?? 0);
  const value = measures[condition.attribute];
  if (Array.isArray(value)) {
    return (
      'values' in condition &&
      value.some((v) => condition.values.includes(v)) === (condition.op === 'one_of')
    );
  }
  if (condition.op === 'one_of') return condition.values.includes(String(value));
  if (condition.op === 'none_of') return !condition.values.includes(String(value));
  if (typeof value !== 'number') return false;
  if (condition.op === 'at_least') return value >= numberOf(condition.value);
  if (condition.op === 'at_most') return value <= numberOf(condition.value);
  return value >= condition.from && value < condition.to;
};

/**
 * MSW mock of `law`'s Admin API (`routes/admin.routes.ts`, read 2026-12-27 from the branch
 * `feat/law-service`): the last versions, a law's line, its amendments as new versions, offences and
 * authorizations. `state.lead` is what the token's role would say: without it, a law in force is refused.
 */
export function createLawMock(data: LawDataset = createLawDataset()) {
  const tokens: (string | null)[] = [];
  const writes: { call: string; body?: unknown }[] = [];
  const state = { lead: true };
  const url = (path: string) => `${LAW_URL}/api/admin${path}`;
  const page = <T>(request: Request, rows: T[]) => {
    const query = new URL(request.url).searchParams;
    const limit = Number(query.get('limit') ?? 20);
    const offset = Number(query.get('offset') ?? 0);
    return HttpResponse.json({
      items: rows.slice(offset, offset + limit),
      total: rows.length,
      limit,
      offset,
    });
  };
  /** Rows matching every filter of the query that they carry. */
  const matching = <T extends object>(request: Request, rows: T[], keys: (keyof T & string)[]) => {
    const query = new URL(request.url).searchParams;
    return rows.filter((row) =>
      keys.every((key) => !query.has(key) || String(row[key]) === query.get(key)),
    );
  };
  const seen = (request: Request) => tokens.push(request.headers.get('authorization'));
  const leadOnly = () => refuse(403, 'LEAD_REQUIRED', 'Only a narration lead may do this');
  const missing = () => refuse(404, 'NOT_FOUND', 'Not found');
  const now = () => new Date().toISOString();
  const last = (id: unknown) => data.laws.find((l) => l.id === id && !l.supersededBy);

  const handlers = [
    http.get(url('/catalogue'), ({ request }) => {
      seen(request);
      return HttpResponse.json(createLawCatalogue());
    }),
    http.get(url('/jurisdictions'), ({ request }) => {
      seen(request);
      return HttpResponse.json({ items: data.jurisdictions });
    }),
    http.get(url('/powers'), ({ request }) => {
      seen(request);
      return HttpResponse.json({ items: data.powers });
    }),
    http.get(url('/zones'), ({ request }) => {
      seen(request);
      return HttpResponse.json(data.zones);
    }),
    http.post(url('/zones'), async ({ request }) => {
      seen(request);
      const { authorityId, ...body } = zPostApiAdminZonesBody.parse(await request.json());
      writes.push({ call: 'POST /zones', body: { authorityId, ...body } });
      const id = crypto.randomUUID();
      const zone = { ...body, id, code: `poi:${id}`, ownerId: authorityId, drawn: true };
      data.zones.items.push(zone);
      return HttpResponse.json(zone, { status: 201 });
    }),
    http.patch(url('/zones/:id'), async ({ request, params }) => {
      seen(request);
      const zone = data.zones.items.find((z) => z.id === params.id);
      if (!zone) return missing();
      const body = zPatchApiAdminZonesByIdBody.parse(await request.json());
      writes.push({ call: `PATCH /zones/${zone.id}`, body });
      return HttpResponse.json(Object.assign(zone, body));
    }),
    http.delete(url('/zones/:id'), ({ request, params }) => {
      seen(request);
      writes.push({ call: `DELETE /zones/${String(params.id)}` });
      data.zones.items = data.zones.items.filter((z) => z.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(url('/laws/findings'), ({ request }) => {
      seen(request);
      return HttpResponse.json({ items: data.findings });
    }),
    http.post(url('/laws/review'), async ({ request }) => {
      seen(request);
      zPostApiAdminLawsReviewBody.parse(await request.json());
      return HttpResponse.json({ findings: data.review });
    }),
    http.get(url('/laws'), ({ request }) => {
      seen(request);
      const line = new URL(request.url).searchParams.has('lineId');
      const rows = matching(request, data.laws, ['authorityId', 'lineId']);
      return page(request, line ? rows : rows.filter((l) => !l.supersededBy));
    }),
    http.get(url('/laws/:id'), ({ request, params }) => {
      seen(request);
      const law = data.laws.find((l) => l.id === params.id);
      return law ? HttpResponse.json({ law, figures: data.figures[law.lineId] ?? [] }) : missing();
    }),
    http.post(url('/laws/preview'), async ({ request }) => {
      seen(request);
      const body = zPostApiAdminLawsPreviewBody.parse(await request.json());
      const applies = (body.conditions ?? []).every((c) => meets(c, body.measures));
      const step = body.steps[Math.min(body.repeat, body.steps.length) - 1] ?? [];
      const fine = step.reduce((sum, s) => {
        if (s.type !== 'fine' && s.type !== 'reward') return sum;
        const value = s.per ? body.measures[s.per.attribute] : undefined;
        const more =
          s.per && typeof value === 'number' ? Math.max(0, value - s.per.above) * s.per.rate : 0;
        return sum + s.amount + more;
      }, 0);
      const standing: Record<string, number> = {};
      const praise: Record<string, number> = {};
      for (const s of step) {
        if (s.type === 'standing') standing[s.domain] = s.points;
        if (s.type === 'praise') praise[s.domain] = s.points;
      }
      const good = step.some((s) => s.type === 'reward');
      return HttpResponse.json({
        applies,
        sanctions: applies ? step : [],
        fine: applies && !good ? Math.round(fine) : 0,
        reward: applies && good ? Math.round(fine) : 0,
        praise: applies ? praise : {},
        standing: applies ? standing : {},
      });
    }),
    http.post(url('/laws'), async ({ request }) => {
      seen(request);
      const body = zNewLaw.parse(await request.json());
      if ((body.enforced ?? true) && !state.lead) return leadOnly();
      const { act, conditions = [] } = body;
      if (createLawCatalogue().acts[act]?.common && conditions.length === 0) {
        return refuse(
          422,
          'LAW_INCOHERENT',
          `conditions: ${act} alone is no offence, say when it is`,
        );
      }
      writes.push({ call: 'POST /laws', body });
      const law: Law = {
        subjects: ['player'],
        scope: { type: 'all' },
        exemptions: [],
        detections: ['auto'],
        graceMinutes: 0,
        memoryDays: 30,
        enforced: true,
        startsAt: now(),
        ...body,
        conditions,
        endsAt: body.endsAt ?? null,
        id: crypto.randomUUID(),
        lineId: crypto.randomUUID(),
        version: 1,
        supersededBy: null,
        createdBy: AUTHOR,
        createdAt: now(),
        repealedBy: null,
      };
      data.laws.unshift(law);
      return HttpResponse.json(law, { status: 201 });
    }),
    http.patch(url('/laws/:id'), async ({ request, params }) => {
      seen(request);
      const before = last(params.id);
      if (!before) return missing();
      const body = zLawAmendment.parse(await request.json());
      if ((before.enforced || body.enforced) && !state.lead) return leadOnly();
      writes.push({ call: `PATCH /laws/${before.id}`, body });
      const law: Law = {
        ...before,
        ...body,
        endsAt: body.endsAt === undefined ? before.endsAt : body.endsAt,
        startsAt: body.startsAt ?? now(),
        id: crypto.randomUUID(),
        version: before.version + 1,
        createdAt: now(),
      };
      before.supersededBy = law.id;
      before.endsAt = law.startsAt;
      data.laws.unshift(law);
      return HttpResponse.json(law);
    }),
    http.post(url('/laws/:id/repeal'), ({ request, params }) => {
      seen(request);
      const law = last(params.id);
      if (!law) return missing();
      if (law.enforced && !state.lead) return leadOnly();
      writes.push({ call: `POST /laws/${law.id}/repeal` });
      Object.assign(law, { endsAt: now(), repealedBy: AUTHOR });
      return HttpResponse.json(law);
    }),
    http.get(url('/offences'), ({ request }) => {
      seen(request);
      return page(
        request,
        matching(request, data.offences, [
          'playerId',
          'authorityId',
          'lineId',
          'placeId',
          'status',
        ]),
      );
    }),
    http.post(url('/offences/:id/pardon'), ({ request, params }) => {
      seen(request);
      const offence = data.offences.find((o) => o.id === params.id);
      if (!offence) return missing();
      if (!state.lead) return leadOnly();
      writes.push({ call: `POST /offences/${offence.id}/pardon` });
      Object.assign(offence, { status: 'pardoned', pardonedBy: AUTHOR });
      return HttpResponse.json(offence);
    }),
    http.get(url('/authorizations'), ({ request }) => {
      seen(request);
      return page(
        request,
        matching(request, data.authorizations, ['authorityId', 'code', 'holderId']),
      );
    }),
    http.post(url('/authorizations'), async ({ request }) => {
      seen(request);
      if (!state.lead) return leadOnly();
      const body = zPostApiAdminAuthorizationsBody.parse(await request.json());
      writes.push({ call: 'POST /authorizations', body });
      const authorization: Authorization = {
        note: '',
        startsAt: now(),
        ...body,
        holderId: body.holderId ?? null,
        holderName: body.holderName ?? null,
        endsAt: body.endsAt ?? null,
        id: crypto.randomUUID(),
        createdBy: AUTHOR,
        createdAt: now(),
        revokedBy: null,
      };
      data.authorizations.unshift(authorization);
      return HttpResponse.json(authorization, { status: 201 });
    }),
    http.post(url('/authorizations/:id/revoke'), ({ request, params }) => {
      seen(request);
      const authorization = data.authorizations.find((p) => p.id === params.id);
      if (!authorization) return missing();
      if (!state.lead) return leadOnly();
      writes.push({ call: `POST /authorizations/${authorization.id}/revoke` });
      Object.assign(authorization, { endsAt: now(), revokedBy: AUTHOR });
      return HttpResponse.json(authorization);
    }),
  ];

  return { handlers, data, tokens, writes, state };
}
