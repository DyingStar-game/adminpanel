import { z } from 'zod';
import type { PostApiAdminAuthorizationsData } from '@dyingstar-admin/contracts/law';
import type { FormError } from './laws';

/** Who can be authorised: someone, a corporation, or everybody of a kind. */
export const HOLDER_TYPES = ['player', 'corporation', 'power', 'office', 'npcs'] as const;
export type HolderType = (typeof HOLDER_TYPES)[number];
/** The holders known by an id. */
export const hasId = (type: HolderType): type is 'player' | 'corporation' | 'power' =>
  type === 'player' || type === 'corporation' || type === 'power';

const AuthorizationFormShape = z.object({
  authorityId: z.guid('required' satisfies FormError),
  code: z
    .string()
    .trim()
    .min(1, 'required' satisfies FormError)
    .max(64, 'tooLong' satisfies FormError),
  holderType: z.enum(HOLDER_TYPES),
  holderId: z.string(),
  /** The office, such as `Greffier`: whoever holds it. */
  holderName: z
    .string()
    .trim()
    .max(64, 'tooLong' satisfies FormError),
  note: z
    .string()
    .trim()
    .max(500, 'tooLong' satisfies FormError),
  endsAt: z
    .string()
    .refine((v) => !v || Date.parse(v) > Date.now(), 'endBeforeStart' satisfies FormError),
});
export type AuthorizationForm = z.infer<typeof AuthorizationFormShape>;

/** The form of an authorization (ADR 0034). `endsAt` is a `datetime-local` value; empty: for good. */
export const AuthorizationFormSchema = AuthorizationFormShape.superRefine((form, ctx) => {
  const missing = (field: keyof AuthorizationForm) =>
    ctx.addIssue({ code: 'custom', path: [field], message: 'required' satisfies FormError });
  if (hasId(form.holderType) && !z.guid().safeParse(form.holderId).success) missing('holderId');
  if (form.holderType === 'office' && !form.holderName) missing('holderName');
});

export const authorizationToGrant = (
  form: AuthorizationForm,
): PostApiAdminAuthorizationsData['body'] => ({
  ...form,
  holderId: hasId(form.holderType) ? form.holderId : null,
  holderName: form.holderType === 'office' ? form.holderName : null,
  endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
});
