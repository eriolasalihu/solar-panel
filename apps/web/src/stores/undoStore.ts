import { create } from 'zustand';

type UndoState = {
  /** The id from the latest "X-Undo-Id" header; null until a change is made. */
  lastUndoId: number | null;
  setLastUndoId: (id: number) => void;
};

// Not persisted: it only tells the header button that a new action exists,
// so it refetches GET /undo (which stays the source of truth).
export const useUndoStore = create<UndoState>()((set) => ({
  lastUndoId: null,
  setLastUndoId: (id) => set({ lastUndoId: id }),
}));
