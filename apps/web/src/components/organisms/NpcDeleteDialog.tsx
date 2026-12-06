import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { TypedConfirmDialog } from '@/components/molecules/TypedConfirmDialog';
import { useBulkDeleteNpcs } from '@/hooks/useNpcActions';
import { writeError } from '@/lib/npcs';

interface NpcDeleteDialogProps {
  /** The rows selected in the roster. */
  selected: { id: string; displayName: string }[];
  onClose: () => void;
  /** After the deletion (the selection is then cleared). */
  onDone: () => void;
}

/**
 * Deletes the selected NPCs for good (ADR 0033): the gateway takes them out of game and deletes
 * their Keycloak account and row, after a typed confirmation. Pausing them is their client's
 * (the cluster client's studio); stopping one in game is a moderation order.
 */
export function NpcDeleteDialog({ selected, onClose, onDone }: NpcDeleteDialogProps) {
  const { t } = useTranslation();
  const remove = useBulkDeleteNpcs();
  const target = t('npcs.remove.selectedTarget', { count: selected.length });

  const deleteAll = async () => {
    try {
      const done = await remove.mutateAsync(selected.map((s) => s.id));
      toast.success(t('npcs.remove.deleted', { count: done?.deleted.length ?? 0 }));
      for (const error of done?.errors ?? []) toast.error(error);
      onDone();
      onClose();
    } catch (error) {
      toast.error(writeError(error, t('npcs.unavailable')));
    }
  };

  return (
    <TypedConfirmDialog
      title={t('npcs.remove.deleteTitle')}
      description={
        <>
          <p>{t('npcs.remove.deleteText', { target })}</p>
          <p className="text-xs text-fg-3">{selected.map((s) => s.displayName).join(', ')}</p>
        </>
      }
      word={t('npcs.remove.word')}
      prompt={t('npcs.remove.typePrompt', { word: t('npcs.remove.word') })}
      confirmLabel={t('npcs.remove.delete')}
      cancelLabel={t('confirm.cancel')}
      pending={remove.isPending}
      onConfirm={() => void deleteAll()}
      onCancel={onClose}
    />
  );
}
