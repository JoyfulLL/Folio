import { useEffect, useState } from 'react';

/**
 * Shared, browser-persisted application preferences.
 *
 * The Vue app stores these in localStorage via its settings store. Keeping one
 * store for both the desktop and mobile React shells means a setting changed
 * on one side is still effective after switching shells or reloading.
 */
const APP_PREFERENCES_KEY = 'folio-mobile-settings';

export interface AppPreferences {
    fontSize: number;
    defaultChartType: string;
    statisticsTimezone: string;
    keywordMatchMode: string;
    colorScheme: string;
    defaultAccountIds: string[];
    defaultCategoryIds: string[];
    defaultTagIds: string[];
    timezone: string;
    swipeBack: boolean;
    animation: boolean;
    showAccountBalance: boolean;
    autoUpdateExchangeRates: boolean;
    showAmountInHomePage: boolean;
    showMonthlyTotal: boolean;
    showTagsInList: boolean;
    showPictureIndicator: boolean;
    autoAddGeolocation: boolean;
    confirmClipboard: boolean;
    autoUploadAiPicture: boolean;
    rememberImportFileType: boolean;
    showTagsInInsights: boolean;
    hideCategoriesWithoutAccounts: boolean;
    accountCategoryOrder: string;
    overviewLayout: string;
    accountsInOverview: string;
    categoriesInOverview: string;
    tagsInOverview: string;
    transactionsPerPage: string;
    totalAmountType: string;
    autoSaveDraft: string;
    pictureQuality: string;
    insightsDefaultDateRange: string;
    accountsInTotal: string;
    reconciliationDateRange: string;
    currencySortBy: string;
    defaultDateRange: string;
    defaultSortingType: string;
    defaultCategoricalChartType: string;
    defaultTrendChartType: string;
    clearCacheOnExit: boolean;
    pictureCacheExpiration: string;
    exchangeRateCacheExpiration: string;
}

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
    fontSize: 4,
    defaultChartType: 'expense',
    statisticsTimezone: 'transaction',
    keywordMatchMode: 'partial',
    colorScheme: 'default',
    defaultAccountIds: [],
    defaultCategoryIds: [],
    defaultTagIds: [],
    timezone: 'Asia/Shanghai',
    swipeBack: true,
    animation: true,
    showAccountBalance: true,
    autoUpdateExchangeRates: true,
    showAmountInHomePage: true,
    showMonthlyTotal: true,
    showTagsInList: true,
    showPictureIndicator: false,
    autoAddGeolocation: false,
    confirmClipboard: true,
    autoUploadAiPicture: false,
    rememberImportFileType: true,
    showTagsInInsights: true,
    hideCategoriesWithoutAccounts: false,
    accountCategoryOrder: 'Default',
    overviewLayout: 'Default',
    accountsInOverview: 'All',
    categoriesInOverview: 'All',
    tagsInOverview: 'All',
    transactionsPerPage: '15',
    totalAmountType: 'inflowsOutflows',
    autoSaveDraft: 'disabled',
    pictureQuality: 'original',
    insightsDefaultDateRange: 'last30',
    accountsInTotal: 'All',
    reconciliationDateRange: 'last30',
    currencySortBy: 'default',
    defaultDateRange: 'last30',
    defaultSortingType: 'displayOrder',
    defaultCategoricalChartType: 'pie',
    defaultTrendChartType: 'line',
    clearCacheOnExit: false,
    pictureCacheExpiration: '30',
    exchangeRateCacheExpiration: 'disabled',
};

export function readAppPreferences(): AppPreferences {
    try {
        const raw = localStorage.getItem(APP_PREFERENCES_KEY);
        if (raw) {
            return { ...DEFAULT_APP_PREFERENCES, ...JSON.parse(raw) as Partial<AppPreferences> };
        }
    } catch {
        // Ignore malformed local settings.
    }
    return { ...DEFAULT_APP_PREFERENCES };
}

export function saveAppPreferences(values: AppPreferences): void {
    localStorage.setItem(APP_PREFERENCES_KEY, JSON.stringify(values));
    document.documentElement.style.fontSize = `${12 + values.fontSize}px`;
}

export function useAppPreferences(): [AppPreferences, (patch: Partial<AppPreferences>) => void] {
    const [values, setValues] = useState(readAppPreferences);

    useEffect(() => {
        document.documentElement.style.fontSize = `${12 + values.fontSize}px`;
    }, [values.fontSize]);

    function update(patch: Partial<AppPreferences>): void {
        setValues((current) => {
            const next = { ...current, ...patch };
            saveAppPreferences(next);
            return next;
        });
    }

    return [values, update];
}
