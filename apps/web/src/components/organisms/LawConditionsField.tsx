import { useState } from 'react';
import { Controller, type FieldErrors, type UseFormReturn, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { MapPinPlusIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import type { LawCatalogue } from '@dyingstar-admin/contracts/law';
import { ChoiceField } from '@/components/molecules/ChoiceField';
import { LabelledField } from '@/components/molecules/LabelledField';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { LawZones } from '@/components/organisms/LawZones';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useLawText } from '@/hooks/useLawText';
import {
  GROUP_OPS,
  isGroupRow,
  MAX_GROUP_DEPTH,
  MAX_SIDE_BY_SIDE,
  newCondition,
  opsOf,
  type ConditionGroupRow,
  type ConditionNode,
  type ConditionOp,
  type ConditionRow,
  type FormError,
  type GroupOp,
  type LawForm,
} from '@/lib/laws';

interface LawConditionsFieldProps {
  form: UseFormReturn<LawForm>;
  catalogue: LawCatalogue;
}

/** When the act is an offence: comparisons, put together in groups as deep as `law` allows. */
export function LawConditionsField({ form, catalogue }: LawConditionsFieldProps) {
  const { t } = useTranslation();
  const act = useWatch({ control: form.control, name: 'act' });
  const good = catalogue.acts[act]?.good;
  const authorityId = useWatch({ control: form.control, name: 'authorityId' });
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-semibold">
        {t(good ? 'laws.form.goodConditions' : 'laws.form.conditions')}
      </legend>
      <p className="text-xs text-fg-3">
        {t(good ? 'laws.form.goodConditionsHint' : 'laws.form.conditionsHint')}
      </p>
      <Controller
        control={form.control}
        name="conditions"
        render={({ field, fieldState }) => (
          <ConditionList
            nodes={field.value}
            onChange={field.onChange}
            errors={fieldState.error as unknown as Errors}
            act={act}
            authorityId={authorityId}
            attributes={catalogue.acts[act]?.attributes ?? {}}
            id=""
            depth={0}
          />
        )}
      />
    </fieldset>
  );
}

/** The errors under a node, along the same path as the values. */
type Errors = (FieldErrors & Record<string | number, unknown>) | undefined;
const under = (errors: Errors, key: string | number) => errors?.[key] as Errors;

interface Shared {
  act: string;
  /** The power that writes the law: its zones are offered. */
  authorityId: string;
  attributes: LawCatalogue['acts'][string]['attributes'];
  /** Where it is, as read by people: `2.1` is the first condition of the second. */
  id: string;
  /** How many groups it is in. */
  depth: number;
  errors: Errors;
}

const useMessage = () => {
  const { t } = useTranslation();
  return (error: Errors) => {
    const code = (error?.message ?? (error?.root as { message?: string } | undefined)?.message) as
      FormError | undefined;
    return code && t(`laws.form.errors.${code}`);
  };
};

interface ConditionListProps extends Shared {
  nodes: ConditionNode[];
  onChange: (nodes: ConditionNode[]) => void;
}

function ConditionList({ nodes, onChange, errors, id, depth, ...shared }: ConditionListProps) {
  const { t } = useTranslation();
  const message = useMessage()(errors);
  const [name] = Object.keys(shared.attributes);
  const first = () => (name ? [newCondition(name, shared.attributes[name]?.type ?? 'text')] : []);
  const full = !name || nodes.length >= MAX_SIDE_BY_SIDE;
  return (
    <>
      {nodes.map((node, i) => {
        const props = {
          ...shared,
          id: id ? `${id}.${i + 1}` : String(i + 1),
          depth,
          errors: under(errors, i),
          onChange: (next: ConditionNode) => onChange(nodes.map((n, j) => (j === i ? next : n))),
          onRemove: () => onChange(nodes.filter((_, j) => j !== i)),
        };
        return isGroupRow(node) ? (
          <GroupField key={i} group={node} {...props} />
        ) : (
          <ComparisonField key={i} row={node} {...props} />
        );
      })}
      {message && (
        <p role="alert" className="text-2xs text-destructive">
          {message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size={depth === 0 ? 'sm' : 'xs'}
          disabled={full}
          onClick={() => onChange([...nodes, ...first()])}
        >
          <PlusIcon />
          {t('laws.form.addCondition')}
        </Button>
        {depth < MAX_GROUP_DEPTH && (
          <Button
            type="button"
            variant="outline"
            size={depth === 0 ? 'sm' : 'xs'}
            disabled={full}
            onClick={() => onChange([...nodes, { op: 'any', of: first() }])}
          >
            <PlusIcon />
            {t('laws.form.addGroup')}
          </Button>
        )}
      </div>
    </>
  );
}

interface NodeProps extends Shared {
  onChange: (node: ConditionNode) => void;
  onRemove: () => void;
}

function RemoveButton({ id, onRemove }: Pick<NodeProps, 'id' | 'onRemove'>) {
  const { t } = useTranslation();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="ml-auto"
      aria-label={t('laws.form.removeCondition', { n: id })}
      onClick={onRemove}
    >
      <Trash2Icon />
    </Button>
  );
}

/** Conditions put together: one of them, all of them, or none. */
function GroupField({
  group,
  onChange,
  onRemove,
  errors,
  depth,
  ...shared
}: NodeProps & { group: ConditionGroupRow }) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t('laws.form.group', { n: shared.id })}
      className="flex flex-col gap-3 rounded-lg border border-l-4 p-3"
    >
      <div className="flex items-center gap-3">
        <OptionSelect<GroupOp>
          size="default"
          label={t('laws.form.groupOp')}
          value={group.op}
          options={GROUP_OPS.map((op) => ({ value: op, label: t(`laws.groups.${op}`) }))}
          onChange={(op) => onChange({ ...group, op })}
          className="w-80"
        />
        <RemoveButton id={shared.id} onRemove={onRemove} />
      </div>
      <ConditionList
        {...shared}
        depth={depth + 1}
        nodes={group.of}
        errors={under(errors, 'of')}
        onChange={(of) => onChange({ ...group, of })}
      />
    </div>
  );
}

/** Compared with a number typed: a select cannot hold an empty value. */
const NUMBER = '-';

function ComparisonField({
  row,
  onChange,
  onRemove,
  act,
  authorityId,
  attributes,
  id,
  errors,
}: NodeProps & { row: ConditionRow }) {
  const { t } = useTranslation();
  const text = useLawText();
  const message = useMessage();
  const set = (fields: Partial<ConditionRow>) => onChange({ ...row, ...fields });
  const attribute = attributes[row.attribute];
  const unit = text.unit(act, row.attribute);
  const withUnit = (label: string) => (unit ? `${label} (${unit})` : label);
  const numbers = Object.keys(attributes).filter(
    (n) => attributes[n]?.type === 'number' && n !== row.attribute,
  );

  const numberInput = (field: 'value' | 'times' | 'from' | 'to', label: string) => {
    const error = message(under(errors, field));
    const inputId = `condition-${id}-${field}`;
    return (
      <LabelledField id={inputId} label={label} error={error} className="w-36">
        <Input
          id={inputId}
          type="number"
          step="any"
          aria-invalid={!!error}
          aria-describedby={`${inputId}-message`}
          value={Number.isNaN(row[field]) ? '' : row[field]}
          onChange={(event) => set({ [field]: event.target.valueAsNumber })}
        />
      </LabelledField>
    );
  };
  const [drawing, setDrawing] = useState(false);
  const valuesError = message(under(errors, 'values'));

  return (
    <div
      role="group"
      aria-label={t('laws.form.condition', { n: id })}
      className="flex flex-wrap items-start gap-3 rounded-lg border p-3"
    >
      <LabelledField id={`condition-${id}-attribute`} label={t('laws.form.attribute')}>
        <OptionSelect<string>
          size="default"
          label={t('laws.form.attribute')}
          value={row.attribute}
          options={Object.keys(attributes).map((n) => ({
            value: n,
            label: text.attribute(act, n),
          }))}
          onChange={(n) => onChange(newCondition(n, attributes[n]?.type ?? 'text'))}
          className="w-44"
        />
      </LabelledField>
      <LabelledField id={`condition-${id}-op`} label={t('laws.form.op')}>
        <OptionSelect<ConditionOp>
          size="default"
          label={t('laws.form.op')}
          value={row.op}
          options={opsOf(attribute?.type ?? 'text').map((op) => ({
            value: op,
            label: t(`laws.ops.${op}`),
          }))}
          onChange={(op) => set({ op })}
          className="w-40"
        />
      </LabelledField>
      {row.op === 'one_of' || row.op === 'none_of' ? (
        <LabelledField
          id={`condition-${id}-values`}
          label={t('laws.form.values')}
          error={valuesError}
          className="min-w-48 flex-1"
        >
          <ChoiceField
            id={`condition-${id}-values`}
            label={t('laws.form.values')}
            value={row.values}
            options={[
              ...(attribute?.choices ?? attribute?.suggestions ?? []).map((v) => ({
                value: v,
                label: attribute?.zones
                  ? t('laws.zones.everywhere', { name: text.value(v) })
                  : text.value(v),
              })),
              ...(attribute?.zones ? text.zonesUnder(authorityId) : []),
            ]}
            onChange={(values) => set({ values })}
            free={!attribute?.choices && !attribute?.zones}
            placeholder={t(attribute?.zones ? 'laws.zones.search' : 'laws.form.valuesHint')}
            invalid={!!valuesError}
          />
          {attribute?.zones && (
            <>
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="self-start"
                onClick={() => setDrawing(true)}
              >
                <MapPinPlusIcon />
                {t('laws.zones.open')}
              </Button>
              <Dialog open={drawing} onOpenChange={setDrawing}>
                <DialogContent className="sm:max-w-4xl">
                  <DialogHeader>
                    <DialogTitle>{t('laws.zones.open')}</DialogTitle>
                    <DialogDescription>{t('laws.zones.lead')}</DialogDescription>
                  </DialogHeader>
                  <LawZones
                    authorityId={authorityId || undefined}
                    onSaved={(code) => {
                      if (!row.values.includes(code)) set({ values: [...row.values, code] });
                      setDrawing(false);
                    }}
                  />
                </DialogContent>
              </Dialog>
            </>
          )}
        </LabelledField>
      ) : row.op === 'between' ? (
        <>
          {numberInput('from', withUnit(t('laws.form.from')))}
          {numberInput('to', withUnit(t('laws.form.to')))}
        </>
      ) : (
        <>
          {numbers.length > 0 && (
            <LabelledField id={`condition-${id}-than`} label={t('laws.form.than')}>
              <OptionSelect<string>
                size="default"
                label={t('laws.form.than')}
                value={row.than || NUMBER}
                options={[
                  { value: NUMBER, label: t('laws.form.thanNumber') },
                  ...numbers.map((n) => ({ value: n, label: text.attribute(act, n) })),
                ]}
                onChange={(than) =>
                  set(
                    than === NUMBER
                      ? { than: '' }
                      : { than, value: Number.isNaN(row.value) ? 0 : row.value },
                  )
                }
                className="w-44"
              />
            </LabelledField>
          )}
          {row.than && numberInput('times', t('laws.form.times'))}
          {numberInput('value', withUnit(t(row.than ? 'laws.form.plus' : 'laws.form.value')))}
        </>
      )}
      <RemoveButton id={id} onRemove={onRemove} />
    </div>
  );
}
