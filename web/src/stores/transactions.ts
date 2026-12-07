import { create } from 'zustand';

interface TransactionsState {
    showAddDialog: boolean;
    refreshKey: number;
    openAddDialog: () => void;
    closeAddDialog: () => void;
    requestRefresh: () => void;
}

export const useTransactionsStore = create<TransactionsState>()((set) => ({
    showAddDialog: false,
    refreshKey: 0,
    openAddDialog: () => set({ showAddDialog: true }),
    closeAddDialog: () => set({ showAddDialog: false }),
    requestRefresh: () => set((state) => ({ refreshKey: state.refreshKey + 1 })),
}));
