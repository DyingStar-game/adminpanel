import { useMemo } from 'react';
import { useSimulationResources } from '@/hooks/useSimulation';
import { useNebulaText } from '~/i18n';
import { catalogue, type Resource } from '~/lib/resources';

const NONE: Resource[] = [];

/** The simulation's resources, named in the language on screen; empty until they are read. */
export function useResources(enabled = true): Resource[] {
  const { locale } = useNebulaText();
  const items = useSimulationResources(enabled).data?.items;
  return useMemo(() => (items ? catalogue(items, locale) : NONE), [items, locale]);
}
