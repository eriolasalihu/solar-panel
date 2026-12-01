import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type SidebarState = {
  /** Icons only (from the `sm` breakpoint; phones use the bottom bar). */
  collapsed: boolean;
  toggle: () => void;
};

// Persisted: the sidebar stays the way the person left it.
export const useSidebarStore = create<SidebarState>()(
  persist(
    (set) => ({
      collapsed: false,
      toggle: () => set((s) => ({ collapsed: !s.collapsed })),
    }),
    { name: 'solar-sidebar' },
  ),
);
