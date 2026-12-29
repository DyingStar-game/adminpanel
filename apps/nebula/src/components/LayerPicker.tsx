import { useLayer } from '~/hooks/useLayer';
import { useNebulaText } from '~/i18n';
import type { Layer } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { DockIcon } from './DockIcon';

/** Lays one thing at a time over the map; the same button clears it. */
export function LayerPicker({ layers }: { layers: readonly Layer[] }) {
  const { n } = useNebulaText();
  const setLayer = useView((s) => s.setLayer);
  const shown = useLayer();
  return layers.map(({ id, icon, label }) => (
    <DockIcon key={id} icon={icon} label={n(label)} active={shown === id}>
      <button
        type="button"
        aria-pressed={shown === id}
        onClick={() => setLayer(shown === id ? null : id)}
      />
    </DockIcon>
  ));
}
