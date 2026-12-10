import { useEffect, useState } from 'react';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSelect } from '@/features/settings/settings-controls';
import { useAppPreferences } from '@/lib/app-preferences';
import { listAccounts } from '@/api/accounts';
import { listCategories } from '@/api/categories';
import { listTags } from '@/api/tags';
import type { AccountInfoResponse, TransactionTagInfoResponse } from '@/api/types';
import { flattenCategories, type CategoryInfo } from '@/features/overview/overview-data';

const DATA_TYPES = [
    { value: 'expense', label: 'Expense' },
    { value: 'income', label: 'Income' },
    { value: 'asset', label: 'Asset' },
    { value: 'net', label: 'Net Assets' },
];

const TIMEZONES = [
    { value: 'transaction', label: 'Transaction timezone' },
    { value: 'local', label: 'Local timezone' },
];

const MATCH_MODES = [
    { value: 'partial', label: 'Partial match' },
    { value: 'prefix', label: 'Prefix match' },
    { value: 'exact', label: 'Exact match' },
];

const DATE_RANGES = [
    { value: 'last7', label: 'Last 7 days' },
    { value: 'last30', label: 'Last 30 days' },
    { value: 'thisMonth', label: 'This month' },
    { value: 'thisYear', label: 'This year' },
    { value: 'all', label: 'All time' },
];

const SORTING_TYPES = [
    { value: 'value', label: 'By value' },
    { value: 'name', label: 'By name' },
    { value: 'displayOrder', label: 'By display order' },
];

const CHART_TYPES = [
    { value: 'pie', label: 'Pie chart' },
    { value: 'donut', label: 'Donut chart' },
    { value: 'bar', label: 'Bar chart' },
    { value: 'line', label: 'Line chart' },
    { value: 'area', label: 'Area chart' },
];

export function StatisticsSettingsPage() {
    const [preferences, updatePreferences] = useAppPreferences();
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [categories, setCategories] = useState<CategoryInfo[]>([]);
    const [tags, setTags] = useState<TransactionTagInfoResponse[]>([]);

    useEffect(() => {
        let active = true;
        void Promise.all([listAccounts({ visibleOnly: false }), listCategories(), listTags()])
            .then(([accountList, categoryList, tagList]) => {
                if (!active) return;
                setAccounts(accountList);
                setCategories(Array.from(flattenCategories(categoryList).values()));
                setTags(tagList);
            })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load filter options'));
        return () => { active = false; };
    }, []);

    const accountOptions = [{ value: '', label: 'All accounts' }, ...accounts.map((item) => ({ value: item.id, label: item.name }))];
    const categoryOptions = [{ value: '', label: 'All categories' }, ...categories.map((item) => ({ value: item.id, label: item.name }))];
    const tagOptions = [{ value: '', label: 'All tags' }, ...tags.map((item) => ({ value: item.id, label: item.name }))];

    function setSingleFilter(field: 'defaultAccountIds' | 'defaultCategoryIds' | 'defaultTagIds', value: string): void {
        updatePreferences({ [field]: value ? [value] : [] });
    }

    return (
        <div className="flex flex-col gap-4">
            <SettingCard title="Common Settings">
                <div className="setting-item-group">
                    <SettingRow label="Default Chart Data Type" controlWidth="24rem">
                        <SettingSelect value={preferences.defaultChartType} options={DATA_TYPES} onChange={(value) => updatePreferences({ defaultChartType: value })} />
                    </SettingRow>
                    <SettingRow label="Timezone Used for Date Range" controlWidth="24rem">
                        <SettingSelect value={preferences.statisticsTimezone} options={TIMEZONES} onChange={(value) => updatePreferences({ statisticsTimezone: value })} />
                    </SettingRow>
                    <SettingRow label="Default Keyword Search Matching Mode" controlWidth="24rem">
                        <SettingSelect value={preferences.keywordMatchMode} options={MATCH_MODES} onChange={(value) => updatePreferences({ keywordMatchMode: value })} />
                    </SettingRow>
                    <SettingRow label="Default Account Filter" controlWidth="24rem">
                        <SettingSelect value={preferences.defaultAccountIds[0] ?? ''} options={accountOptions} onChange={(value) => setSingleFilter('defaultAccountIds', value)} />
                    </SettingRow>
                    <SettingRow label="Default Transaction Category Filter" controlWidth="24rem">
                        <SettingSelect value={preferences.defaultCategoryIds[0] ?? ''} options={categoryOptions} onChange={(value) => setSingleFilter('defaultCategoryIds', value)} />
                    </SettingRow>
                    <SettingRow label="Default Tag Filter" controlWidth="24rem">
                        <SettingSelect value={preferences.defaultTagIds[0] ?? ''} options={tagOptions} onChange={(value) => setSingleFilter('defaultTagIds', value)} />
                    </SettingRow>
                    <SettingRow label="Default Sort Order" controlWidth="24rem">
                        <SettingSelect value={preferences.defaultSortingType} options={SORTING_TYPES} onChange={(value) => updatePreferences({ defaultSortingType: value })} />
                    </SettingRow>
                    <SettingRow label="Default Date Range" controlWidth="24rem">
                        <SettingSelect value={preferences.defaultDateRange} options={DATE_RANGES} onChange={(value) => updatePreferences({ defaultDateRange: value })} />
                    </SettingRow>
                </div>
            </SettingCard>

            <SettingCard title="Chart Settings">
                <div className="setting-item-group">
                    <SettingRow label="Default Chart Type" controlWidth="24rem">
                        <SettingSelect value={preferences.defaultCategoricalChartType} options={CHART_TYPES} onChange={(value) => updatePreferences({ defaultCategoricalChartType: value })} />
                    </SettingRow>
                    <SettingRow label="Default Trend Chart Type" controlWidth="24rem">
                        <SettingSelect value={preferences.defaultTrendChartType} options={CHART_TYPES.slice(3)} onChange={(value) => updatePreferences({ defaultTrendChartType: value })} />
                    </SettingRow>
                </div>
            </SettingCard>
        </div>
    );
}
