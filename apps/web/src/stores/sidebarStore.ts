import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type SidebarState = {
  /** Icons only (from the `sm` breakpoint; phones use the bottom bar). */
  collapsed: boolean;
  toggle: () => void;
  setCollapsed: (collapsed: boolean) => void;
  /**
   * On a work page (a project, a Terreni project) the sidebar folds on its
   * own for room. Opened there, it stays open on that page only: this
   * holds the page it was opened on. Not remembered.
   */
  openOn: string | null;
  setOpenOn: (path: string | null) => void;
};

// The person's own choice is persisted: the sidebar stays the way they
// left it everywhere but on the work pages.
export const useSidebarStore = create<SidebarState>()(
  persist(
    (set) => ({
      collapsed: false,
      toggle: () => set((s) => ({ collapsed: !s.collapsed })),
      setCollapsed: (collapsed) => set({ collapsed }),
      openOn: null,
      setOpenOn: (openOn) => set({ openOn }),
    }),
    {
      name: 'solar-sidebar',
      partialize: (s) => ({ collapsed: s.collapsed }),
    },
  ),
);
