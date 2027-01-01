import { useState } from 'react';
import { ErrorCode } from '@dyingstar-admin/schemas';
import { useDuplicateItem, useUpdateItem } from '@/hooks/mutations';
import { useChildrenCounts } from '@/hooks/queries';
import { useItemCheck } from '@/hooks/useItemCheck';
import { ApiError } from '@/lib/api';
import { useView } from '~/stores/view';
import { useMoveInGame } from './useMoveInGame';
import type { Placement } from './usePlacement';

/**
 * Doing what is being placed: the same checks and the same writes as the panel's own forms (ADR
 * 0009, 0017, 0022). What the game changed meanwhile is read again, never written over.
 */
export function usePlacing(placement: Placement | null, planet: string) {
  const inGame = useMoveInGame(placement?.placing, planet);
  const { place, select } = useView.getState();
  const update = useUpdateItem();
  const duplicate = useDuplicateItem();
  const check = useItemCheck();
  const [problem, setProblem] = useState<string | null>(null);
  const copies = placement?.placing.act === 'copy';
  const contents = useChildrenCounts(placement?.item?.object_uuid, copies).data?.total ?? 0;
  const { item = null, preset = null } = placement ?? {};
  const changes = preset && {
    parent_id: preset.parentId,
    position: preset.position,
    rotation: preset.rotation,
  };
  const moved = item && changes && { ...item, object_data: { ...item.object_data, ...changes } };

  const run = async () => {
    if (!placement || !item || !changes || !moved) return;
    const { of } = placement.placing;
    setProblem(null);
    try {
      if (copies) {
        const [copy] = await duplicate.mutateAsync({
          uuid: item.object_uuid,
          ...changes,
          children: true,
        });
        place(null);
        if (copy && of) select({ kind: of.kind, id: copy.object_uuid });
        return;
      }
      const verdict = await check.run({
        item: moved,
        mode: 'edit',
        changed: Object.keys(changes),
      });
      if (verdict !== 'save') return;
      await update.mutateAsync({
        uuid: item.object_uuid,
        object_type: item.object_type,
        base: item.object_data,
        changes,
      });
      await inGame.send(item.object_uuid);
      place(null);
    } catch (error) {
      if (error instanceof ApiError && error.code === ErrorCode.editConflict) {
        await placement.refetch();
        setProblem('moved');
      } else setProblem(error instanceof Error ? error.message : String(error));
    }
  };
  return {
    run,
    sends: inGame.applies,
    /** What it holds, copied with it. */
    contents,
    problem,
    findings: check.findings,
    unchecked: check.failed,
    /** Warned already: doing it again does it. */
    anyway: check.confirming(moved),
    pending: update.isPending || duplicate.isPending || check.checking || inGame.pending,
  };
}
