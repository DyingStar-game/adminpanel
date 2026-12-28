import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { Law } from '@dyingstar-admin/contracts/law';
import { lawsToFile, type Ground } from '@/lib/lawFile';
import { useJurisdictions, usePowers, useZones } from './useLaws';

/** The zones, places and powers laws name; undefined until all are known. */
export function useLawGround(): Ground | undefined {
  const zones = useZones().data?.items;
  const places = useJurisdictions().data?.items;
  const powers = usePowers().data?.items;
  return zones && places && powers && { zones, places, powers };
}

/** Downloads laws as a file the import reads (ADR 0034); undefined until their names are known. */
export function useLawExport() {
  const { t } = useTranslation();
  const ground = useLawGround();
  return (
    ground &&
    ((laws: Law[]) => {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(lawsToFile(laws, ground), null, 2)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = `laws-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(t('laws.file.exported', { count: laws.length }));
    })
  );
}
