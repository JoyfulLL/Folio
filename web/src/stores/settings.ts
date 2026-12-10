import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isEnableApplicationLock } from '@/lib/settings';

const FORCE_DESKTOP_KEY = 'folio-force-desktop';

function readForceDesktop(): boolean {
    try {
        return localStorage.getItem(FORCE_DESKTOP_KEY) === '1';
    } catch {
        return false;
    }
}

interface SettingsState {
    showAddTransactionButtonInDesktopNavbar: boolean;
    showInsightsExplorerButtonInDesktopNavbar: boolean;
    excludedAccountIdsInTotal: string[];
    appLocked: boolean;
    mobilePreview: boolean;
    forceDesktop: boolean;
    desktopOverviewPageLayout: string;
    setShowAddTransactionButtonInDesktopNavbar: (value: boolean) => void;
    setShowInsightsExplorerButtonInDesktopNavbar: (value: boolean) => void;
    setExcludedAccountIdsInTotal: (value: string[]) => void;
    setAppLocked: (value: boolean) => void;
    setMobilePreview: (value: boolean) => void;
    setForceDesktop: (value: boolean) => void;
    setDesktopOverviewPageLayout: (value: string) => void;
}

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set) => ({
            showAddTransactionButtonInDesktopNavbar: true,
            showInsightsExplorerButtonInDesktopNavbar: true,
            excludedAccountIdsInTotal: [],
            appLocked: isEnableApplicationLock(),
            mobilePreview: false,
            forceDesktop: readForceDesktop(),
            desktopOverviewPageLayout: '',
            setShowAddTransactionButtonInDesktopNavbar: (value) => set({ showAddTransactionButtonInDesktopNavbar: value }),
            setShowInsightsExplorerButtonInDesktopNavbar: (value) => set({ showInsightsExplorerButtonInDesktopNavbar: value }),
            setExcludedAccountIdsInTotal: (value) => set({ excludedAccountIdsInTotal: value }),
            setAppLocked: (value) => set({ appLocked: value }),
            setMobilePreview: (value) => set({ mobilePreview: value }),
            setForceDesktop: (value) => {
                try {
                    localStorage.setItem(FORCE_DESKTOP_KEY, value ? '1' : '0');
                } catch {
                    // Ignore unavailable local storage.
                }
                set({ forceDesktop: value });
            },
            setDesktopOverviewPageLayout: (value) => set({ desktopOverviewPageLayout: value }),
        }),
        { name: 'folio-settings' },
    ),
);
