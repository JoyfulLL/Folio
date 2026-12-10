import { create } from 'zustand';
import { KeywordMatchMode } from '@/core/text';
import { getApplicationSettings } from '@/lib/settings';

export interface StatisticsFilterPatch {
    filterAccountIds?: Record<string, boolean>;
    filterCategoryIds?: Record<string, boolean>;
    tagFilter?: string;
    keyword?: string;
    matchMode?: number;
}

interface StatisticsFilterState {
    initialized: boolean;
    filterAccountIds: Record<string, boolean>;
    filterCategoryIds: Record<string, boolean>;
    tagFilter: string;
    keyword: string;
    matchMode: number;
    initFromSettings: () => void;
    update: (patch: StatisticsFilterPatch) => void;
}

export const useStatisticsFilterStore = create<StatisticsFilterState>((set, get) => ({
    initialized: false,
    filterAccountIds: {},
    filterCategoryIds: {},
    tagFilter: '',
    keyword: '',
    matchMode: KeywordMatchMode.Default.type,
    initFromSettings: () => {
        if (get().initialized) {
            return;
        }

        const statistics = getApplicationSettings().statistics;

        set({
            initialized: true,
            filterAccountIds: { ...statistics.defaultAccountFilter },
            filterCategoryIds: { ...statistics.defaultTransactionCategoryFilter },
            tagFilter: '',
            keyword: '',
            matchMode: statistics.defaultKeywordMatchMode,
        });
    },
    update: (patch) => set(patch),
}));
