import { emptyLaw, newCondition, newExemption, newSanction, type LawForm } from './laws';

/** Ready-made laws a new one can start from (ADR 0034): everything in them can be changed. */
export const LAW_TEMPLATES = [
  'damage',
  'depotParking',
  'speeding',
  'overload',
  'headlights',
  'restrictedZone',
  'curfew',
  'stormShelter',
  'wealthFine',
  'strangersCurfew',
  'badPayers',
  'theft',
  'handling',
  'intrusion',
  'broughtBack',
  'borrowedVehicle',
] as const;
export type LawTemplate = (typeof LAW_TEMPLATES)[number];

const listed = (attribute: string, ...values: string[]) => ({
  ...newCondition(attribute, 'text'),
  values,
});
const between = (attribute: string, from: number, to: number) => ({
  ...newCondition(attribute, 'number'),
  op: 'between' as const,
  from,
  to,
});
const step = (...sanctions: ReturnType<typeof newSanction>[]) => ({ sanctions });
const warning = newSanction();
const fine = (amount: number, per = '', rate = 1, above = 0) =>
  newSanction({ type: 'fine', amount, per, rate, above });
const standing = (domain: string, points: number) =>
  newSanction({ type: 'standing', domain, points });

const TEMPLATES: Record<LawTemplate, Partial<LawForm>> = {
  damage: {
    act: 'damage',
    words: {
      en: {
        title: 'You break it, you pay for it',
        description: 'Whoever damages something pays for its repair.',
      },
      fr: { title: 'Qui casse paie', description: 'Qui dégrade un objet paie sa réparation.' },
    },
    steps: [step(fine(0, 'cost'))],
  },
  depotParking: {
    act: 'parking',
    words: {
      en: {
        title: 'Keep the depot clear',
        description: 'No vehicle may be left in the cargo depot without an authorization.',
      },
      fr: {
        title: 'Dépôt dégagé',
        description: 'Aucun véhicule ne peut être laissé dans le dépôt sans autorisation.',
      },
    },
    conditions: [listed('zone', 'depot')],
    exemptions: [newExemption({ code: 'depot-parking' })],
    graceMinutes: 10,
    steps: [step(warning), step(fine(100)), step(fine(300), standing('transport', 2))],
  },
  speeding: {
    act: 'driving',
    words: {
      en: {
        title: 'Slow down in the village',
        description: 'Driving is limited to 30 km/h in the village.',
      },
      fr: {
        title: 'On ralentit au village',
        description: 'La vitesse est limitée à 30 km/h dans le village.',
      },
    },
    conditions: [{ ...newCondition('speed', 'number'), value: 30 }],
    steps: [step(warning), step(fine(50, 'speed', 5, 30))],
  },
  overload: {
    act: 'driving',
    words: {
      en: {
        title: 'No overloaded vehicles',
        description: 'A vehicle may not carry more than its allowed payload.',
      },
      fr: {
        title: 'Pas de surcharge',
        description: 'Un véhicule ne peut pas porter plus que sa charge permise.',
      },
    },
    conditions: [{ ...newCondition('load', 'number'), value: 101 }],
    steps: [step(warning), step(fine(100, 'load', 10, 100))],
  },
  headlights: {
    act: 'driving',
    words: {
      en: { title: 'Headlights on at night', description: 'Headlights must be on at night.' },
      fr: {
        title: 'Phares allumés la nuit',
        description: 'Les phares doivent être allumés la nuit.',
      },
    },
    conditions: [between('hour', 20, 6), listed('lights', 'no')],
    graceMinutes: 1,
    steps: [step(warning), step(fine(50))],
  },
  restrictedZone: {
    act: 'presence',
    words: {
      en: {
        title: 'Authorised people only',
        description: 'The cargo depot is closed to whoever has no authorization.',
      },
      fr: {
        title: 'Accès réservé',
        description: 'Le dépôt est interdit à qui n’a pas d’autorisation.',
      },
    },
    conditions: [listed('zone', 'depot')],
    exemptions: [newExemption({ code: 'depot-access' })],
    graceMinutes: 2,
    steps: [step(warning), step(fine(150))],
  },
  curfew: {
    act: 'presence',
    words: {
      en: {
        title: 'Night curfew',
        description: 'Nobody outside at night, except those with a pass.',
      },
      fr: {
        title: 'Couvre-feu',
        description: 'Personne dehors la nuit, sauf avec un laissez-passer.',
      },
    },
    conditions: [between('hour', 23, 5)],
    exemptions: [newExemption({ code: 'night-pass' })],
    graceMinutes: 5,
    steps: [step(warning), step(fine(100))],
  },
  stormShelter: {
    act: 'presence',
    words: {
      en: {
        title: 'Take shelter during the storm',
        description: 'Nobody on foot outside once the storm is there.',
      },
      fr: {
        title: 'À l’abri pendant la tempête',
        description: 'Personne à pied dehors quand la tempête est là.',
      },
    },
    conditions: [listed('alarm', 'during'), listed('on_foot', 'yes')],
    graceMinutes: 3,
    steps: [step(warning), step(fine(80))],
  },
  wealthFine: {
    act: 'driving',
    words: {
      en: {
        title: 'Speeding costs what you can afford',
        description: 'Over 50 km/h, or over 30 km/h in the depot: 1% of the account.',
      },
      fr: {
        title: 'Excès de vitesse selon les moyens',
        description: 'Au-delà de 50 km/h, ou de 30 km/h au dépôt : 1 % du compte.',
      },
    },
    conditions: [
      {
        op: 'any',
        of: [
          { ...newCondition('speed', 'number'), value: 50 },
          {
            op: 'all',
            of: [{ ...newCondition('speed', 'number'), value: 30 }, listed('zone', 'depot')],
          },
        ],
      },
    ],
    steps: [step(warning), step(fine(50, 'balance', 0.01))],
  },
  strangersCurfew: {
    act: 'presence',
    words: {
      en: {
        title: 'Strangers inside at night',
        description: 'At night only citizens may be outside, except during a storm alarm.',
      },
      fr: {
        title: 'Pas d’étrangers la nuit',
        description: 'La nuit, seuls les citoyens restent dehors, sauf pendant une alerte tempête.',
      },
    },
    conditions: [
      between('hour', 22, 6),
      { op: 'none', of: [listed('member', 'yes'), listed('alarm', 'warning', 'during')] },
    ],
    graceMinutes: 5,
    steps: [step(warning), step(fine(100))],
  },
  badPayers: {
    act: 'driving',
    words: {
      en: {
        title: 'Pay your fines before you drive',
        description: 'Whoever owes 500 credits of fines may not drive.',
      },
      fr: {
        title: 'Payez vos amendes avant de conduire',
        description: 'Qui doit 500 crédits d’amendes ne peut pas conduire.',
      },
    },
    conditions: [{ ...newCondition('unpaid', 'number'), value: 500 }],
    steps: [step(warning), step(standing('transport', 5))],
  },
  theft: {
    act: 'theft',
    words: {
      en: {
        title: 'Theft',
        description: 'Whoever takes goods that are not theirs has 5 minutes to put them back.',
      },
      fr: {
        title: 'Vol',
        description:
          'Qui prend une marchandise qui n’est pas à lui a 5 minutes pour la remettre à sa place.',
      },
    },
    graceMinutes: 5,
    steps: [step(fine(200, 'kg', 5), standing('transport', 5))],
  },
  handling: {
    act: 'handling',
    words: {
      en: {
        title: 'Handling stolen goods',
        description: 'Selling goods that belong to somebody else costs more than it brings.',
      },
      fr: {
        title: 'Recel',
        description: 'Vendre la marchandise de quelqu’un d’autre coûte plus que ça ne rapporte.',
      },
    },
    steps: [step(fine(300, 'kg', 10), standing('delivery', 5))],
  },
  intrusion: {
    act: 'intrusion',
    words: {
      en: {
        title: 'Everyone in their own home',
        description: 'Nobody uses the doors and furniture of somebody else.',
      },
      fr: {
        title: 'Chacun chez soi',
        description: 'On ne touche pas aux portes et aux meubles des autres.',
      },
    },
    steps: [step(fine(150)), step(fine(400), standing('divers', 5))],
  },
  broughtBack: {
    act: 'return',
    words: {
      en: {
        title: 'Reward for lost goods',
        description: 'Whoever brings back stolen or abandoned goods is thanked.',
      },
      fr: {
        title: 'Récompense pour les caisses perdues',
        description: 'Qui rapporte une marchandise volée ou abandonnée est remercié.',
      },
    },
    steps: [
      step(
        newSanction({ type: 'reward', amount: 50, per: 'kg', rate: 1, above: 0 }),
        newSanction({ type: 'praise', domain: 'delivery', points: 1 }),
      ),
    ],
  },
  borrowedVehicle: {
    act: 'driving',
    words: {
      en: {
        title: 'Not your vehicle',
        description: 'Nobody drives a vehicle whose plate bears another name.',
      },
      fr: {
        title: 'Pas votre véhicule',
        description: 'On ne conduit pas un véhicule dont la plaque porte un autre nom.',
      },
    },
    conditions: [listed('owner', 'other')],
    exemptions: [newExemption({ code: 'driver' })],
    graceMinutes: 2,
    steps: [step(warning), step(fine(200), standing('transport', 3))],
  },
};

/** The form filled with a ready-made law, always on trial. */
export const lawFromTemplate = (template: LawTemplate, authorityId: string): LawForm => ({
  ...emptyLaw(authorityId),
  ...structuredClone(TEMPLATES[template]),
});
