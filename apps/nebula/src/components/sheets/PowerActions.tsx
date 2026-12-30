import { useTranslation } from 'react-i18next';
import { DisbandOrganisationDialog } from '@/components/organisms/DisbandOrganisationDialog';
import { PoliticalEntityDialog } from '@/components/organisms/PoliticalEntityDialog';
import { PoliticalParentDialog } from '@/components/organisms/PoliticalParentDialog';
import { TransferOrganisationDialog } from '@/components/organisms/TransferOrganisationDialog';
import type { usePoliticalEntity } from '@/hooks/useOrganisations';
import { levelsAbove, politicalMembers } from '@/lib/organisations';
import { useView } from '~/stores/view';
import { DialogActions, type DialogAction } from '../DialogActions';

type Entity = NonNullable<ReturnType<typeof usePoliticalEntity>['data']>;

/** What can be done to a power. */
export function PowerActions({ entity }: { entity: Entity }) {
  const { t } = useTranslation();
  const select = useView((s) => s.select);
  const attach: DialogAction = {
    label: t('organisations.manage.attach'),
    dialog: (close) => (
      <PoliticalParentDialog entity={entity} parent={entity.parent} onClose={close} />
    ),
  };
  return (
    <DialogActions
      actions={[
        {
          label: t('organisations.manage.edit'),
          dialog: (close) => <PoliticalEntityDialog entity={entity} onClose={close} />,
        },
        ...(levelsAbove(entity.type).length > 0 ? [attach] : []),
        {
          label: t('organisations.manage.transfer'),
          dialog: (close) => (
            <TransferOrganisationDialog
              kind="politics"
              organisation={entity}
              candidates={politicalMembers(entity.members).filter((m) => !m.head)}
              onClose={close}
            />
          ),
        },
        {
          label: t('organisations.manage.disband'),
          dialog: (close) => (
            <DisbandOrganisationDialog
              kind="politics"
              organisation={entity}
              onClose={close}
              onDisbanded={() => select(null)}
            />
          ),
        },
      ]}
    />
  );
}
