import { useNavigate } from 'react-router';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSelect, SettingSwitch } from '@/features/settings/settings-controls';
import { useThemeStore, type ThemeMode } from '@/stores/theme';
import { useSettingsStore } from '@/stores/settings';
import { useAppPreferences, type AppPreferences } from '@/lib/app-preferences';

type PreferencesState = AppPreferences;

const COLOR_SCHEME_LABELS: Record<string, string> = {
    default: 'Default',
    colorful: 'Colorful',
    monochrome: 'Monochrome',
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
        { value: 'local', label: 'Local timezone' },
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
    const navigate = useNavigate();
    const mode = useThemeStore((state) => state.mode);
    const setMode = useThemeStore((state) => state.setMode);
    const showAddButton = useSettingsStore((state) => state.showAddTransactionButtonInDesktopNavbar);
    const setShowAddButton = useSettingsStore((state) => state.setShowAddTransactionButtonInDesktopNavbar);
    const showInsightsButton = useSettingsStore((state) => state.showInsightsExplorerButtonInDesktopNavbar);
    const setShowInsightsButton = useSettingsStore((state) => state.setShowInsightsExplorerButtonInDesktopNavbar);

    const [prefs, updatePrefs] = useAppPreferences();

    function setPref<K extends keyof PreferencesState>(field: K, value: PreferencesState[K]): void {
        updatePrefs({ [field]: value });
    }

    function chooseOption(field: 'accountCategoryOrder' | 'colorScheme', label: string, options: string[]): void {
        const value = window.prompt(label, prefs[field])?.trim();

        if (!value) {
            return;
        }

        if (!options.includes(value)) {
            showSnackbarMessage(`Choose one of: ${options.join(', ')}`);
            return;
        }

        setPref(field, value);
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
                    <button
                        type="button"
                        className="folio-btn"
                        onClick={() => chooseOption('accountCategoryOrder', 'Account category order', ['Default', 'Custom'])}
                    >
                        {prefs.accountCategoryOrder}
                    </button>
                </SettingRow>
                <SettingRow label="Chart Color Scheme">
                    <button
                        type="button"
                        className="folio-btn"
                        onClick={() => chooseOption('colorScheme', 'Chart color scheme', ['default', 'colorful', 'monochrome'])}
                    >
                        {COLOR_SCHEME_LABELS[prefs.colorScheme] ?? prefs.colorScheme}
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
                    <button type="button" className="folio-btn" onClick={() => navigate('/overview/edit')}>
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
                        value={prefs.statisticsTimezone}
                        options={OPTIONS.timezoneForStatistics}
                        onChange={(value) => setPref('statisticsTimezone', value)}
                    />
                </SettingRow>
                <SettingRow label="Accounts Included in Overview Statistics">
                    <button type="button" className="folio-btn" onClick={() => navigate('/account/list')}>
                        {prefs.accountsInOverview}
                    </button>
                </SettingRow>
                <SettingRow label="Transaction Categories Included in Overview Statistics">
                    <button type="button" className="folio-btn" onClick={() => navigate('/category/list')}>
                        {prefs.categoriesInOverview}
                    </button>
                </SettingRow>
                <SettingRow label="Transaction Tags Included in Overview Statistics">
                    <button type="button" className="folio-btn" onClick={() => navigate('/tag/list')}>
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
                        value={prefs.keywordMatchMode}
                        options={OPTIONS.keywordMatchModes}
                        onChange={(value) => setPref('keywordMatchMode', value)}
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
                    <button type="button" className="folio-btn" onClick={() => navigate('/account/list')}>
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
