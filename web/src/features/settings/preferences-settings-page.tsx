import { useState } from 'react';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSelect, SettingSwitch } from '@/features/settings/settings-controls';
import { useThemeStore, type ThemeMode } from '@/stores/theme';
import { useSettingsStore } from '@/stores/settings';

interface PreferencesState {
    timezone: string;
    showAccountBalance: boolean;
    accountCategoryOrder: string;
    chartColorScheme: string;
    autoUpdateExchangeRates: boolean;
    overviewLayout: string;
    showAmountInHomePage: boolean;
    timezoneForStatistics: string;
    accountsInOverview: string;
    categoriesInOverview: string;
    tagsInOverview: string;
    transactionsPerPage: string;
    showMonthlyTotal: boolean;
    totalAmountType: string;
    showTagsInList: boolean;
    showPictureIndicator: boolean;
    defaultKeywordMatchMode: string;
    autoSaveDraft: string;
    autoAddGeolocation: boolean;
    pictureQuality: string;
    confirmClipboard: boolean;
    autoUploadAiPicture: boolean;
    rememberImportFileType: boolean;
    insightsDefaultDateRange: string;
    showTagsInInsights: boolean;
    accountsInTotal: string;
    hideCategoriesWithoutAccounts: boolean;
    reconciliationDateRange: string;
    currencySortBy: string;
}

const INITIAL_PREFERENCES: PreferencesState = {
    timezone: 'Asia/Tokyo',
    showAccountBalance: true,
    accountCategoryOrder: 'Default',
    chartColorScheme: 'Default',
    autoUpdateExchangeRates: false,
    overviewLayout: 'Default',
    showAmountInHomePage: true,
    timezoneForStatistics: 'transaction',
    accountsInOverview: 'All',
    categoriesInOverview: 'All',
    tagsInOverview: 'All',
    transactionsPerPage: '25',
    showMonthlyTotal: true,
    totalAmountType: 'inflowsOutflows',
    showTagsInList: true,
    showPictureIndicator: true,
    defaultKeywordMatchMode: 'partial',
    autoSaveDraft: 'disabled',
    autoAddGeolocation: false,
    pictureQuality: 'original',
    confirmClipboard: true,
    autoUploadAiPicture: false,
    rememberImportFileType: true,
    insightsDefaultDateRange: 'last30',
    showTagsInInsights: true,
    accountsInTotal: 'All',
    hideCategoriesWithoutAccounts: false,
    reconciliationDateRange: 'last30',
    currencySortBy: 'default',
};

const OPTIONS = {
    themes: [
        { value: 'light', label: 'Light' },
        { value: 'dark', label: 'Dark' },
        { value: 'system', label: 'Auto' },
    ],
    timezones: [
        { value: 'Asia/Tokyo', label: '(UTC+9:00) Asia/Tokyo' },
        { value: 'Asia/Shanghai', label: '(UTC+8:00) Asia/Shanghai' },
        { value: 'Asia/Bangkok', label: '(UTC+7:00) Asia/Bangkok' },
        { value: 'UTC', label: '(UTC+0:00) UTC' },
        { value: 'America/New_York', label: '(UTC-5:00) America/New_York' },
        { value: 'America/Los_Angeles', label: '(UTC-8:00) America/Los_Angeles' },
    ],
    timezoneForStatistics: [
        { value: 'transaction', label: 'Transaction timezone' },
        { value: 'user', label: 'User timezone' },
    ],
    transactionsPerPage: [
        { value: '10', label: '10' },
        { value: '25', label: '25' },
        { value: '50', label: '50' },
        { value: '100', label: '100' },
    ],
    totalAmountTypes: [
        { value: 'inflowsOutflows', label: 'Inflows and Outflows' },
        { value: 'incomeExpense', label: 'Income and Expense' },
    ],
    keywordMatchModes: [
        { value: 'partial', label: 'Partial match' },
        { value: 'prefix', label: 'Prefix match' },
        { value: 'exact', label: 'Exact match' },
    ],
    autoSaveDrafts: [
        { value: 'disabled', label: 'Disabled' },
        { value: 'enabled', label: 'Enabled' },
        { value: 'confirmation', label: 'Ask for confirmation' },
    ],
    pictureQualities: [
        { value: 'original', label: 'Original' },
        { value: 'high', label: 'High' },
        { value: 'medium', label: 'Medium' },
        { value: 'low', label: 'Low' },
    ],
    insightsDateRanges: [
        { value: 'last30', label: 'Last 30 days' },
        { value: 'last90', label: 'Last 90 days' },
        { value: 'thisMonth', label: 'This month' },
        { value: 'thisYear', label: 'This year' },
    ],
    reconciliationDateRanges: [
        { value: 'last30', label: 'Last 30 days' },
        { value: 'last90', label: 'Last 90 days' },
        { value: 'thisMonth', label: 'This month' },
        { value: 'thisYear', label: 'This year' },
    ],
    currencySorting: [
        { value: 'default', label: 'Default order' },
        { value: 'name', label: 'Currency name' },
        { value: 'code', label: 'Currency code' },
    ],
};

export function PreferencesSettingsPage() {
    const mode = useThemeStore((state) => state.mode);
    const setMode = useThemeStore((state) => state.setMode);
    const showAddButton = useSettingsStore((state) => state.showAddTransactionButtonInDesktopNavbar);
    const setShowAddButton = useSettingsStore((state) => state.setShowAddTransactionButtonInDesktopNavbar);
    const showInsightsButton = useSettingsStore((state) => state.showInsightsExplorerButtonInDesktopNavbar);
    const setShowInsightsButton = useSettingsStore((state) => state.setShowInsightsExplorerButtonInDesktopNavbar);

    const [prefs, setPrefs] = useState<PreferencesState>({ ...INITIAL_PREFERENCES });

    function setPref<K extends keyof PreferencesState>(field: K, value: PreferencesState[K]): void {
        setPrefs((current) => ({ ...current, [field]: value }));
    }

    function showDemoOnlyMessage(): void {
        showSnackbarMessage('This setting is not available in the demo');
    }

    return (
        <div className="flex flex-col gap-4">
            <SettingCard title="General Settings">
                <SettingRow label="Theme" controlWidth="24rem">
                    <SettingSelect
                        value={mode}
                        options={OPTIONS.themes}
                        onChange={(value) => setMode(value as ThemeMode)}
                    />
                </SettingRow>
                <SettingRow label="Timezone" controlWidth="24rem">
                    <SettingSelect
                        value={prefs.timezone}
                        options={OPTIONS.timezones}
                        onChange={(value) => setPref('timezone', value)}
                    />
                </SettingRow>
                <SettingRow label="Show Account Balance">
                    <SettingSwitch
                        checked={prefs.showAccountBalance}
                        onChange={(value) => setPref('showAccountBalance', value)}
                    />
                </SettingRow>
                <SettingRow label="Account Category Order">
                    <button type="button" className="folio-btn" onClick={showDemoOnlyMessage}>
                        {prefs.accountCategoryOrder}
                    </button>
                </SettingRow>
                <SettingRow label="Chart Color Scheme">
                    <button type="button" className="folio-btn" onClick={showDemoOnlyMessage}>
                        {prefs.chartColorScheme}
                    </button>
                </SettingRow>
                <SettingRow label="Auto-update Exchange Rates Data">
                    <SettingSwitch
                        checked={prefs.autoUpdateExchangeRates}
                        onChange={(value) => setPref('autoUpdateExchangeRates', value)}
                    />
                </SettingRow>
            </SettingCard>

            <SettingCard title="Navigation Bar">
                <SettingRow label="Show Add Transaction Button">
                    <SettingSwitch checked={showAddButton} onChange={setShowAddButton} />
                </SettingRow>
                <SettingRow label="Show Insights Explorer Button">
                    <SettingSwitch checked={showInsightsButton} onChange={setShowInsightsButton} />
                </SettingRow>
            </SettingCard>

            <SettingCard title="Overview Page">
                <SettingRow label="Home Page Layout">
                    <button type="button" className="folio-btn" onClick={showDemoOnlyMessage}>
                        {prefs.overviewLayout}
                    </button>
                </SettingRow>
                <SettingRow label="Show Amount">
                    <SettingSwitch
                        checked={prefs.showAmountInHomePage}
                        onChange={(value) => setPref('showAmountInHomePage', value)}
                    />
                </SettingRow>
                <SettingRow label="Timezone Used for Statistics" controlWidth="24rem">
                    <SettingSelect
                        value={prefs.timezoneForStatistics}
                        options={OPTIONS.timezoneForStatistics}
                        onChange={(value) => setPref('timezoneForStatistics', value)}
                    />
                </SettingRow>
                <SettingRow label="Accounts Included in Overview Statistics">
                    <button type="button" className="folio-btn" onClick={showDemoOnlyMessage}>
                        {prefs.accountsInOverview}
                    </button>
                </SettingRow>
                <SettingRow label="Transaction Categories Included in Overview Statistics">
                    <button type="button" className="folio-btn" onClick={showDemoOnlyMessage}>
                        {prefs.categoriesInOverview}
                    </button>
                </SettingRow>
                <SettingRow label="Transaction Tags Included in Overview Statistics">
                    <button type="button" className="folio-btn" onClick={showDemoOnlyMessage}>
                        {prefs.tagsInOverview}
                    </button>
                </SettingRow>
            </SettingCard>

            <SettingCard title="Transaction List Page">
                <SettingRow label="Transactions Per Page" controlWidth="8rem">
                    <SettingSelect
                        value={prefs.transactionsPerPage}
                        options={OPTIONS.transactionsPerPage}
                        onChange={(value) => setPref('transactionsPerPage', value)}
                    />
                </SettingRow>
                <SettingRow label="Show Monthly Total Amount">
                    <SettingSwitch
                        checked={prefs.showMonthlyTotal}
                        onChange={(value) => setPref('showMonthlyTotal', value)}
                    />
                </SettingRow>
                <SettingRow label="Total Amount Calculation Method" controlWidth="24rem">
                    <SettingSelect
                        value={prefs.totalAmountType}
                        options={OPTIONS.totalAmountTypes}
                        onChange={(value) => setPref('totalAmountType', value)}
                    />
                </SettingRow>
                <SettingRow label="Show Transaction Tags">
                    <SettingSwitch
                        checked={prefs.showTagsInList}
                        onChange={(value) => setPref('showTagsInList', value)}
                    />
                </SettingRow>
                <SettingRow label="Show Transaction Picture Indicator">
                    <SettingSwitch
                        checked={prefs.showPictureIndicator}
                        onChange={(value) => setPref('showPictureIndicator', value)}
                    />
                </SettingRow>
                <SettingRow label="Default Keyword Search Matching Mode" controlWidth="24rem">
                    <SettingSelect
                        value={prefs.defaultKeywordMatchMode}
                        options={OPTIONS.keywordMatchModes}
                        onChange={(value) => setPref('defaultKeywordMatchMode', value)}
                    />
                </SettingRow>
            </SettingCard>

            <SettingCard title="Transaction Edit Page">
                <SettingRow label="Automatically Save Draft" controlWidth="24rem">
                    <SettingSelect
                        value={prefs.autoSaveDraft}
                        options={OPTIONS.autoSaveDrafts}
                        onChange={(value) => setPref('autoSaveDraft', value)}
                    />
                </SettingRow>
                <SettingRow label="Automatically Add Geolocation">
                    <SettingSwitch
                        checked={prefs.autoAddGeolocation}
                        onChange={(value) => setPref('autoAddGeolocation', value)}
                    />
                </SettingRow>
                <SettingRow label="Transaction Picture Upload Quality" controlWidth="24rem">
                    <SettingSelect
                        value={prefs.pictureQuality}
                        options={OPTIONS.pictureQualities}
                        onChange={(value) => setPref('pictureQuality', value)}
                    />
                </SettingRow>
            </SettingCard>

            <SettingCard title="AI Clipboard Text Recognition">
                <SettingRow label="Always Require Confirmation of Clipboard Content Before Submission">
                    <SettingSwitch
                        checked={prefs.confirmClipboard}
                        onChange={(value) => setPref('confirmClipboard', value)}
                    />
                </SettingRow>
            </SettingCard>

            <SettingCard title="AI Image Recognition">
                <SettingRow label="Auto Upload AI Recognition Image as Transaction Picture">
                    <SettingSwitch
                        checked={prefs.autoUploadAiPicture}
                        onChange={(value) => setPref('autoUploadAiPicture', value)}
                    />
                </SettingRow>
            </SettingCard>

            <SettingCard title="Import Transaction Dialog">
                <SettingRow label="Remember Last Selected File Type">
                    <SettingSwitch
                        checked={prefs.rememberImportFileType}
                        onChange={(value) => setPref('rememberImportFileType', value)}
                    />
                </SettingRow>
            </SettingCard>

            <SettingCard title="Insights Explorer Page">
                <SettingRow label="Default Date Range" controlWidth="24rem">
                    <SettingSelect
                        value={prefs.insightsDefaultDateRange}
                        options={OPTIONS.insightsDateRanges}
                        onChange={(value) => setPref('insightsDefaultDateRange', value)}
                    />
                </SettingRow>
                <SettingRow label="Show Transaction Tags">
                    <SettingSwitch
                        checked={prefs.showTagsInInsights}
                        onChange={(value) => setPref('showTagsInInsights', value)}
                    />
                </SettingRow>
            </SettingCard>

            <SettingCard title="Account List Page">
                <SettingRow label="Accounts Included in Total">
                    <button type="button" className="folio-btn" onClick={showDemoOnlyMessage}>
                        {prefs.accountsInTotal}
                    </button>
                </SettingRow>
                <SettingRow label="Hide Categories Without Accounts">
                    <SettingSwitch
                        checked={prefs.hideCategoriesWithoutAccounts}
                        onChange={(value) => setPref('hideCategoriesWithoutAccounts', value)}
                    />
                </SettingRow>
                <SettingRow label="Default Date Range for Reconciliation Statement Button" controlWidth="24rem">
                    <SettingSelect
                        value={prefs.reconciliationDateRange}
                        options={OPTIONS.reconciliationDateRanges}
                        onChange={(value) => setPref('reconciliationDateRange', value)}
                    />
                </SettingRow>
            </SettingCard>

            <SettingCard title="Exchange Rates Data Page">
                <SettingRow label="Sort by" controlWidth="24rem">
                    <SettingSelect
                        value={prefs.currencySortBy}
                        options={OPTIONS.currencySorting}
                        onChange={(value) => setPref('currencySortBy', value)}
                    />
                </SettingRow>
            </SettingCard>
        </div>
    );
}
