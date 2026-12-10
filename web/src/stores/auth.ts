import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import * as authApi from '@/api/users';
import type { AuthResponse, RegisterResponse, UserBasicInfo } from '@/api/types';
import { useCustomIconsStore } from '@/stores/customIcons';
import {
    clearCurrentTokenAndUserInfo,
    getCurrentToken,
    getCurrentUserInfo,
    updateCurrentToken,
    updateCurrentUserInfo,
} from '@/lib/userstate';

const LEGACY_AUTH_STORAGE_KEY = 'folio-auth';

function migrateLegacyAuthStorage(): void {
    try {
        const raw = localStorage.getItem(LEGACY_AUTH_STORAGE_KEY);

        if (!raw) {
            return;
        }

        const stored = JSON.parse(raw) as { state?: { token?: string; user?: UserBasicInfo } };

        if (stored.state?.token && !getCurrentToken()) {
            updateCurrentToken(stored.state.token);
        }

        if (stored.state?.user && !getCurrentUserInfo()) {
            updateCurrentUserInfo(stored.state.user);
        }

        localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
    } catch {
        // Ignore invalid or unavailable legacy storage.
    }
}

migrateLegacyAuthStorage();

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

const initialToken = getCurrentToken();
const initialUser = getCurrentUserInfo();

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            token: initialToken,
            user: initialUser as UserBasicInfo | null,
            status: initialToken ? 'authenticated' : 'idle',

            login: async (loginName, password) => {
                const response = await authApi.authorize({ loginName, password });

                updateCurrentToken(response.token);

                if (response.user) {
                    updateCurrentUserInfo(response.user);
                }

                set({
                    token: response.token,
                    user: response.user ?? null,
                    status: 'authenticated',
                });

                return response;
            },

            register: async (data) => {
                const response = await authApi.register(data);

                updateCurrentToken(response.token);

                if (response.user) {
                    updateCurrentUserInfo(response.user);
                }

                set({
                    token: response.token,
                    user: response.user ?? null,
                    status: 'authenticated',
                });

                return response;
            },

            applySession: (response) => {
                updateCurrentToken(response.token);

                if (response.user) {
                    updateCurrentUserInfo(response.user);
                }

                set({
                    token: response.token,
                    user: response.user ?? null,
                    status: 'authenticated',
                });
            },

            refreshProfile: async () => {
                try {
                    const profile = await authApi.getUserProfile();
                    updateCurrentUserInfo(profile as UserBasicInfo);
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

                clearCurrentTokenAndUserInfo(true);
                set({ token: null, user: null, status: 'unauthenticated' });
            },

            clearSession: () => {
                clearCurrentTokenAndUserInfo(true);
                // The custom icon list carries the previous user's scoped
                // icon URLs; drop it so the next account reloads its own.
                useCustomIconsStore.getState().resetCustomIcons();
                set({ token: null, user: null, status: 'unauthenticated' });
            },
        }),
        {
            name: LEGACY_AUTH_STORAGE_KEY,
            partialize: () => ({}),
        },
    ),
);
