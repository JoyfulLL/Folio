import { create } from 'zustand';

import { getCurrentUnixTime, } from '@/lib/datetime.ts';
import { isEquals } from '@/lib/common.ts';
import logger from '@/lib/logger.ts';

import {
    deleteCustomIcon,
    listCustomIcons,
    moveCustomIcons,
    uploadCustomIcon as uploadCustomIconRequest,
} from '@/api/customIcons';
import type {
    UserCustomIconInfoResponse,
    UserCustomIconMoveRequest,
} from '@/models/user_custom_icon.ts';

import { deleteCustomIconCacheEntry } from '@/lib/cache.ts';

/**
 * Port of the original Vue app's userCustomIcons store (src/stores/userCustomIcon.ts).
 *
 * The backend only accepts a derived scoped token (or the full session token)
 * on GET /icons/:file, and the icon URLs it hands out via
 * v1/custom_icons/list.json (`originalUrl`) carry that server-generated token.
 * Mirroring the Vue app, this store is the single source of truth for
 * `iconId -> originalUrl`, so existing custom icons uploaded from the Vue
 * frontend keep displaying unchanged after switching to the React frontend.
 */
export interface CustomIconsState {
    allCustomIcons: UserCustomIconInfoResponse[];
    customIconListExpiresAt: number;
    customIconListStateInvalid: boolean;
    loadAllCustomIcons: (options?: { force?: boolean }) => Promise<UserCustomIconInfoResponse[]>;
    uploadCustomIcon: (iconFile: File, clientSessionId?: string) => Promise<UserCustomIconInfoResponse>;
    changeCustomIconDisplayOrder: (from: number, to: number) => Promise<void>;
    updateCustomIconDisplayOrders: () => Promise<boolean>;
    deleteCustomIcon: (customIcon: UserCustomIconInfoResponse) => Promise<boolean>;
    getUserCustomIconUrl: (customIconOrIconId: UserCustomIconInfoResponse | string | number) => string | undefined;
    resetCustomIcons: () => void;
}

let loadingPromise: Promise<UserCustomIconInfoResponse[]> | null = null;

export const useCustomIconsStore = create<CustomIconsState>()((set, get) => ({
    allCustomIcons: [],
    customIconListExpiresAt: 0,
    customIconListStateInvalid: true,

    loadAllCustomIcons: ({ force }: { force?: boolean } = {}): Promise<UserCustomIconInfoResponse[]> => {
        if (loadingPromise) {
            return loadingPromise;
        }

        const { customIconListStateInvalid, customIconListExpiresAt, allCustomIcons } = get();

        if (!force && !customIconListStateInvalid && customIconListExpiresAt > getCurrentUnixTime()) {
            return Promise.resolve(allCustomIcons);
        }

        const currentPromise = loadingPromise = listCustomIcons().then(response => {
            if (loadingPromise !== currentPromise) {
                logger.error('loadingPromise is invalid after retrieving custom icon list');
                loadingPromise = null;
                throw new Error('An error occurred');
            }

            const expiresAt = response.expiresAt;

            if (force && isEquals(allCustomIcons, response.items)) {
                loadingPromise = null;
                const error = new Error('Custom icon list is up to date') as Error & { isUpToDate?: boolean };
                error.isUpToDate = true;
                throw error;
            }

            set({
                allCustomIcons: response.items,
                customIconListExpiresAt: expiresAt,
                customIconListStateInvalid: false,
            });
            loadingPromise = null;

            return get().allCustomIcons;
        }).catch(error => {
            if (loadingPromise === currentPromise) {
                loadingPromise = null;
            }

            if (force) {
                logger.error('failed to force load custom icon list', error);
            } else {
                logger.error('failed to load custom icon list', error);
            }

            throw error;
        });

        return loadingPromise;
    },

    uploadCustomIcon: (iconFile: File, clientSessionId?: string): Promise<UserCustomIconInfoResponse> => {
        return uploadCustomIconRequest(iconFile, clientSessionId).then(customIcon => {
            set(state => ({ allCustomIcons: [...state.allCustomIcons, customIcon] }));
            return customIcon;
        });
    },

    changeCustomIconDisplayOrder: (from: number, to: number): Promise<void> => {
        const { allCustomIcons, customIconListStateInvalid } = get();

        if (!allCustomIcons[from] || !allCustomIcons[to]) {
            return Promise.reject(new Error('Unable to move custom icon'));
        }

        if (!customIconListStateInvalid) {
            set({ customIconListStateInvalid: true });
        }

        const reordered = [...allCustomIcons];
        const [moved] = reordered.splice(from, 1);
        reordered.splice(to, 0, moved!);
        set({ allCustomIcons: reordered });

        return Promise.resolve();
    },

    updateCustomIconDisplayOrders: (): Promise<boolean> => {
        const { allCustomIcons } = get();
        const newDisplayOrders = allCustomIcons.map((icon, index) => ({
            id: icon.id,
            displayOrder: index + 1,
        }));

        const request: UserCustomIconMoveRequest = { newDisplayOrders };

        return moveCustomIcons(request).then(result => {
            return get().loadAllCustomIcons({ force: false }).then(() => {
                if (get().customIconListStateInvalid) {
                    set({ customIconListStateInvalid: false });
                }

                return result;
            });
        });
    },

    deleteCustomIcon: (customIcon: UserCustomIconInfoResponse): Promise<boolean> => {
        return deleteCustomIcon({ id: customIcon.id }).then(result => {
            set(state => ({
                allCustomIcons: state.allCustomIcons.filter(icon => icon.id !== customIcon.id),
            }));

            deleteCustomIconCacheEntry(customIcon.originalUrl).catch(error => {
                logger.warn('failed to delete custom icon cache entry', error);
            });

            return result;
        });
    },

    getUserCustomIconUrl: (customIconOrIconId: UserCustomIconInfoResponse | string | number): string | undefined => {
        if (typeof customIconOrIconId === 'object' && customIconOrIconId !== null) {
            return customIconOrIconId.originalUrl;
        }

        const iconId = String(customIconOrIconId);

        for (const customIcon of get().allCustomIcons) {
            if (customIcon.id === iconId) {
                return customIcon.originalUrl;
            }
        }

        return undefined;
    },

    resetCustomIcons: (): void => {
        loadingPromise = null;
        set({
            allCustomIcons: [],
            customIconListExpiresAt: 0,
            customIconListStateInvalid: true,
        });
    },
}));
