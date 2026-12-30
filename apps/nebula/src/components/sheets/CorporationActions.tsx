import { useTranslation } from 'react-i18next';
import { CorporationDialog } from '@/components/organisms/CorporationDialog';
import { DisbandOrganisationDialog } from '@/components/organisms/DisbandOrganisationDialog';
import { TransferOrganisationDialog } from '@/components/organisms/TransferOrganisationDialog';
import type { useCorporation } from '@/hooks/useOrganisations';
import { corporationMembers } from '@/lib/organisations';
import { useView } from '~/stores/view';
import { DialogActions } from '../DialogActions';

type Corporation = NonNullable<ReturnType<typeof useCorporation>['data']>;

/** What can be done to a corporation, as its CEO would. */
export function CorporationActions({ corporation }: { corporation: Corporation }) {
  const { t } = useTranslation();
  const select = useView((s) => s.select);
  return (
    <DialogActions
      actions={[
        {
          label: t('organisations.manage.edit'),
          dialog: (close) => <CorporationDialog corporation={corporation} onClose={close} />,
        },
        {
          label: t('organisations.manage.transfer'),
          dialog: (close) => (
            <TransferOrganisationDialog
              kind="corporation"
              organisation={corporation}
              candidates={corporationMembers(corporation.members).filter((m) => !m.head)}
              onClose={close}
            />
          ),
        },
        {
          label: t('organisations.manage.disband'),
          dialog: (close) => (
            <DisbandOrganisationDialog
              kind="corporation"
              organisation={corporation}
              onClose={close}
              onDisbanded={() => select(null)}
            />
          ),
        },
      ]}
    />
  );
}
