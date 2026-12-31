import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Camera } from '~/lib/camera';

interface TeamState {
  /** One looks without being seen; what one does stays in the journal. */
  discreet: boolean;
  /** The colleague whose view one follows. */
  following: string | null;
  setDiscreet: (discreet: boolean) => void;
  follow: (user: string | null) => void;
}

export const useTeam = create<TeamState>()(
  persist(
    (set) => ({
      discreet: false,
      following: null,
      setDiscreet: (discreet) => set({ discreet }),
      follow: (following) => set({ following }),
    }),
    { name: 'nebula-team', partialize: ({ discreet }) => ({ discreet }) },
  ),
);

/** Where the camera is, written by the map as it draws: read now and then, it redraws nothing. */
export const watching: { camera: Camera | null } = { camera: null };

/**
 * The changes of the others: the last one known, and the last one when the thing at hand was
 * opened. A write says the second: what came since, its author may not have seen.
 */
export const seen: { last: string | null; opened: string | null } = { last: null, opened: null };
