import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthResponse, IAuthUser } from '@/interfaces';

type AuthState = {
  token: string | null;
  user: IAuthUser | null;
  setSession: (session: AuthResponse) => void;
  setUser: (user: IAuthUser) => void;
  clearSession: () => void;
};

// Persisted so a reload keeps you logged in.
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: ({ accessToken, user }) => set({ token: accessToken, user }),
      setUser: (user) => set({ user }),
      clearSession: () => set({ token: null, user: null }),
    }),
    { name: 'solar-auth' },
  ),
);
