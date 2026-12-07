import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import * as authApi from '@/api/users';
import type { AuthResponse, RegisterResponse, UserBasicInfo } from '@/api/types';

interface AuthState {
    token: string | null;
    user: UserBasicInfo | null;
    status: 'idle' | 'authenticated' | 'unauthenticated';
    login: (loginName: string, password: string) => Promise<AuthResponse>;
    register: (data: authApi.RegisterRequest) => Promise<RegisterResponse>;
    applySession: (response: AuthResponse) => void;
    refreshProfile: () => Promise<UserBasicInfo | null>;
    logout: () => Promise<void>;
    clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            token: null,
            user: null,
            status: 'idle',

            login: async (loginName, password) => {
                const response = await authApi.authorize({ loginName, password });

                set({
                    token: response.token,
                    user: response.user ?? null,
                    status: 'authenticated',
                });

                return response;
            },

            register: async (data) => {
                const response = await authApi.register(data);

                set({
                    token: response.token,
                    user: response.user ?? null,
                    status: 'authenticated',
                });

                return response;
            },

            applySession: (response) => {
                set({
                    token: response.token,
                    user: response.user ?? null,
                    status: 'authenticated',
                });
            },

            refreshProfile: async () => {
                try {
                    const profile = await authApi.getUserProfile();
                    set((state) => ({ user: { ...state.user, ...profile } }));
                    return profile;
                } catch {
                    return null;
                }
            },

            logout: async () => {
                try {
                    await authApi.logout();
                } catch {
                    // backend unreachable — clear local session anyway
                }

                set({ token: null, user: null, status: 'unauthenticated' });
            },

            clearSession: () => {
                set({ token: null, user: null, status: 'unauthenticated' });
            },
        }),
        {
            name: 'folio-auth',
            partialize: (state) => ({ token: state.token, user: state.user }),
        },
    ),
);
