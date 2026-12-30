import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DisbandOrganisationDialog } from '@/components/organisms/DisbandOrganisationDialog';
import { PoliticalEntityDialog } from '@/components/organisms/PoliticalEntityDialog';
import { PoliticalParentDialog } from '@/components/organisms/PoliticalParentDialog';
import { TransferOrganisationDialog } from '@/components/organisms/TransferOrganisationDialog';
import { Button } from '@/components/ui/button';
import type { usePoliticalEntity } from '@/hooks/useOrganisations';
import { levelsAbove, politicalMembers } from '@/lib/organisations';
import { useView } from '~/stores/view';

type Entity = NonNullable<ReturnType<typeof usePoliticalEntity>['data']>;
type Action = 'edit' | 'attach' | 'transfer' | 'disband';

/** What can be done to a power; each opens, says what will change, and asks again. */
export function PowerActions({ entity }: { entity: Entity }) {
  const { t } = useTranslation();
  const select = useView((s) => s.select);
  const [asked, setAsked] = useState<Action | null>(null);
  const close = () => setAsked(null);
  const actions: Action[] = [
    'edit',
    ...(levelsAbove(entity.type).length > 0 ? (['attach'] as const) : []),
    'transfer',
    'disband',
  ];
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Button key={action} size="sm" variant="outline" onClick={() => setAsked(action)}>
            {t(`organisations.manage.${action}`)}
          </Button>
        ))}
      </div>
      {asked === 'edit' && <PoliticalEntityDialog entity={entity} onClose={close} />}
      {asked === 'attach' && (
        <PoliticalParentDialog entity={entity} parent={entity.parent} onClose={close} />
      )}
      {asked === 'transfer' && (
        <TransferOrganisationDialog
          kind="politics"
          organisation={entity}
          candidates={politicalMembers(entity.members).filter((m) => !m.head)}
          onClose={close}
        />
      )}
      {asked === 'disband' && (
        <DisbandOrganisationDialog
          kind="politics"
          organisation={entity}
          onClose={close}
          onDisbanded={() => select(null)}
        />
      )}
    </>
  );
}
