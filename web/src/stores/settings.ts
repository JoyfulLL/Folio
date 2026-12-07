import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SettingsState {
    showAddTransactionButtonInDesktopNavbar: boolean;
    showInsightsExplorerButtonInDesktopNavbar: boolean;
    setShowAddTransactionButtonInDesktopNavbar: (value: boolean) => void;
    setShowInsightsExplorerButtonInDesktopNavbar: (value: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set) => ({
            showAddTransactionButtonInDesktopNavbar: true,
            showInsightsExplorerButtonInDesktopNavbar: true,
            setShowAddTransactionButtonInDesktopNavbar: (value) => set({ showAddTransactionButtonInDesktopNavbar: value }),
            setShowInsightsExplorerButtonInDesktopNavbar: (value) => set({ showInsightsExplorerButtonInDesktopNavbar: value }),
        }),
        { name: 'folio-settings' },
    ),
);
