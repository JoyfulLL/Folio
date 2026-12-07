import { useState } from 'react';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSelect } from '@/features/settings/settings-controls';

interface StatisticsSettingsForm {
    defaultStatisticType: string;
    defaultDateRange: string;
    defaultGrouping: string;
}

const INITIAL_FORM: StatisticsSettingsForm = {
    defaultStatisticType: 'expense',
    defaultDateRange: 'last30',
    defaultGrouping: 'byMonth',
};

const OPTIONS = {
    statisticTypes: [
        { value: 'expense', label: 'Expense' },
        { value: 'income', label: 'Income' },
        { value: 'asset', label: 'Asset' },
    ],
    dateRanges: [
        { value: 'last7', label: 'Last 7 days' },
        { value: 'last30', label: 'Last 30 days' },
        { value: 'thisMonth', label: 'This month' },
        { value: 'thisYear', label: 'This year' },
        { value: 'all', label: 'All time' },
    ],
    groupings: [
        { value: 'byDay', label: 'By day' },
        { value: 'byWeek', label: 'By week' },
        { value: 'byMonth', label: 'By month' },
        { value: 'byYear', label: 'By year' },
        { value: 'byCategory', label: 'By category' },
    ],
};

export function StatisticsSettingsPage() {
    const [form, setForm] = useState<StatisticsSettingsForm>({ ...INITIAL_FORM });
    const [savedForm, setSavedForm] = useState<StatisticsSettingsForm>({ ...INITIAL_FORM });

    const changed = JSON.stringify(form) !== JSON.stringify(savedForm);

    function setField<K extends keyof StatisticsSettingsForm>(field: K, value: StatisticsSettingsForm[K]): void {
        setForm((current) => ({ ...current, [field]: value }));
    }

    function save(): void {
        setSavedForm({ ...form });
        showSnackbarMessage('Statistics settings saved');
    }

    function reset(): void {
        setForm({ ...savedForm });
    }

    return (
        <SettingCard title="Statistics Settings">
            <div className="setting-item-group">
                <SettingRow label="Default Statistic Type" controlWidth="24rem">
                    <SettingSelect
                        value={form.defaultStatisticType}
                        options={OPTIONS.statisticTypes}
                        onChange={(value) => setField('defaultStatisticType', value)}
                    />
                </SettingRow>
                <SettingRow label="Default Date Range" controlWidth="24rem">
                    <SettingSelect
                        value={form.defaultDateRange}
                        options={OPTIONS.dateRanges}
                        onChange={(value) => setField('defaultDateRange', value)}
                    />
                </SettingRow>
                <SettingRow label="Default Grouping" controlWidth="24rem">
                    <SettingSelect
                        value={form.defaultGrouping}
                        options={OPTIONS.groupings}
                        onChange={(value) => setField('defaultGrouping', value)}
                    />
                </SettingRow>
            </div>

            <div className="setting-item__footer">
                <button type="button" className="folio-btn folio-btn--primary" disabled={!changed} onClick={save}>
                    Save
                </button>
                <button type="button" className="folio-btn folio-btn--tonal" onClick={reset}>
                    Reset
                </button>
            </div>
        </SettingCard>
    );
}
