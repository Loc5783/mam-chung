import { create } from "zustand";
export type Profile = {
  id: string;
  email: string;
  name: string;
  timezone: string;
  createdAt: string;
};
type AuthState = {
  user: Profile | null;
  accessToken: string | null;
  /** Opened on the owner's machine without signing in. */
  local: boolean;
  status: "loading" | "authenticated" | "anonymous" | "error";
  setSession: (accessToken: string, user: Profile, local?: boolean) => void;
  updateUser: (user: Profile) => void;
  clear: () => void;
  setError: () => void;
  setLoading: () => void;
};
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  local: false,
  status: "loading",
  setSession: (accessToken, user, local = false) =>
    set({ accessToken, user, local, status: "authenticated" }),
  updateUser: (user) => set({ user }),
  clear: () => set({ user: null, accessToken: null, status: "anonymous" }),
  setError: () => set({ user: null, accessToken: null, status: "error" }),
  setLoading: () => set({ status: "loading" }),
}));
