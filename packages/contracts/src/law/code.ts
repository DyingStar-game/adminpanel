import type { z } from 'zod';
import type {
  Comparison,
  Condition,
  ConditionGroup,
  Finding,
  LocalizedText,
  Power,
  Zone,
} from './generated/types.gen';
import type { zCatalogue, zNewLaw, zSanction } from './generated/zod.gen';

/** Short names of what the panel handles; the generated operations keep their long ones. */
export type LawCatalogue = z.infer<typeof zCatalogue>;
export type LawAct = LawCatalogue['acts'][string];
export type LawAttribute = LawAct['attributes'][string];
/** From the types: Zod loses the shape of what holds itself. */
export type LawCondition = Condition;
export type LawComparison = Comparison;
export type LawConditionGroup = ConditionGroup;
export type LawFinding = Finding;
export type LawPower = Power;
export type LawZone = Zone;
/** A text by language code; one not translated yet is missing. */
export type LawWords = LocalizedText;
export type LawSanction = z.infer<typeof zSanction>;
export type LawDraft = z.infer<typeof zNewLaw>;
