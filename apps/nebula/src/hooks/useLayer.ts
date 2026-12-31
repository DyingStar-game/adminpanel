import { subjectOf, type LayerId } from '~/lib/subjects';
import { useView } from '~/stores/view';

/** The layer over the map now, if it is one of these; so none has to know whose map it is. */
export const useLayer = <T extends LayerId>(among?: readonly T[]): T | null =>
  useView((s) => {
    const chosen = s.layers[s.subject];
    const shown = chosen === undefined ? subjectOf(s.subject).layer : chosen;
    return ((among ? among.find((id) => id === shown) : shown) ?? null) as T | null;
  });
