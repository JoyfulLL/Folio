import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { getApplicationSettings, updateApplicationSettingsValue } from '@/lib/settings';
import { clearAllBrowserCaches, loadBrowserCacheStatistics, updateMapCacheExpiration, updateTransactionPictureCacheExpiration } from '@/lib/cache';
import type { BrowserCacheStatistics } from '@/core/cache';
import {
    clearWebAuthnConfig,
    decryptToken,
    encryptToken,
    getUserAppLockState,
    isCorrectPinCode,
    saveWebAuthnConfig,
} from '@/lib/userstate';
import { isWebAuthnCompletelySupported, registerWebAuthnCredential } from '@/lib/webauthn';
import { useAuthStore } from '@/stores/auth';
import { useSettingsStore } from '@/stores/settings';
import { useThemeStore, type ThemeMode } from '@/stores/theme';
import { ACCOUNT_CATEGORIES } from '@/features/accounts/account-categories';
import { MobileListGroup, MobileRow } from '@/features/mobile/mobile-ui';
import {
    ActionBar,
    SelectRow,
    ToggleRow,
    useMobileSettings,
} from '@/features/mobile/mobile-settings-detail-pages';
import {
    disableCloudSettings,
    getCloudSettings,
    updateCloudSettings,
    type ApplicationCloudSetting,
} from '@/api/settings';
import { mdiCloudOutline, mdiDeleteOutline, mdiLockOutline } from '@mdi/js';

const CLOUD_SETTING_KEYS = [
    { key: 'showAddTransactionButtonInDesktopNavbar', name: 'Show Add Transaction Button', mobile: false, desktop: true },
    { key: 'showInsightsExplorerButtonInDesktopNavbar', name: 'Show Insights Explorer Button', mobile: false, desktop: true },
    { key: 'totalAmountExcludeAccountIds', name: 'Excluded Accounts in Total', mobile: true, desktop: true },
];

export function MobilePreferencesSettingsPage() {
    const navigate = useNavigate();
    const [values, update] = useMobileSettings();
    const mode = useThemeStore((state) => state.mode);
    const setMode = useThemeStore((state) => state.setMode);
    const [draft, setDraft] = useState({
        transactionsPerPage: '25',
        totalAmountType: 'inflowsOutflows',
        autoSaveDraft: 'disabled',
        pictureQuality: 'original',
        insightsDateRange: 'last30',
        accountsInTotal: 'All',
        reconciliationDateRange: 'last30',
        currencySortBy: 'default',
    });

    function setDraftValue<K extends keyof typeof draft>(field: K, value: typeof draft[K]): void {
        setDraft((current) => ({ ...current, [field]: value }));
    }

    const colorSchemeLabel = values.colorScheme === 'default' ? 'Default' : values.colorScheme === 'colorful' ? 'Colorful' : 'Monochrome';

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="General Settings">
                <SelectRow
                    title="Theme"
                    value={mode}
                    options={[
                        { value: 'light', label: 'Light' },
                        { value: 'dark', label: 'Dark' },
                        { value: 'system', label: 'System' },
                    ]}
                    onChange={(value) => setMode(value as ThemeMode)}
                />
                <ToggleRow title="Show Account Balance" checked={values.showAccountBalance} onChange={(showAccountBalance) => update({ showAccountBalance })} />
                <MobileRow title="Account Category Order" to="/settings/account_category_display_order" after="Custom" />
                <MobileRow title="Chart Color Scheme" to="/settings/chart_color_scheme" after={colorSchemeLabel} />
                <ToggleRow title="Auto-update Exchange Rates Data" checked={values.autoUpdateExchangeRates} onChange={(autoUpdateExchangeRates) => update({ autoUpdateExchangeRates })} />
            </MobileListGroup>

            <MobileListGroup title="Overview Page">
                <MobileRow title="Home Page Layout" to="/settings/overview_layout" after="Custom" />
                <ToggleRow title="Show Amount" checked={values.showAmountInHomePage} onChange={(showAmountInHomePage) => update({ showAmountInHomePage })} />
                <SelectRow
                    title="Timezone Used for Statistics"
                    value={values.statisticsTimezone}
                    options={[
                        { value: 'transaction', label: 'Transaction Timezone' },
                        { value: 'local', label: 'Local Timezone' },
                    ]}
                    onChange={(statisticsTimezone) => update({ statisticsTimezone })}
                />
                <MobileRow title="Accounts Included in Overview Statistics" to="/settings/filter/account?type=homePageOverview" after={values.defaultAccountIds.length ? 'Custom' : 'All'} />
                <MobileRow title="Transaction Categories Included in Overview Statistics" to="/settings/filter/category?type=homePageOverview" after={values.defaultCategoryIds.length ? 'Custom' : 'All'} />
                <MobileRow title="Transaction Tags Included in Overview Statistics" to="/settings/filter/tag?type=homePageOverview" after={values.defaultTagIds.length ? 'Custom' : 'All'} />
            </MobileListGroup>

            <MobileListGroup title="Transaction List Page">
                <ToggleRow title="Show Monthly Total Amount" checked={values.showMonthlyTotal} onChange={(showMonthlyTotal) => update({ showMonthlyTotal })} />
                <SelectRow
                    title="Total Amount Calculation Method"
                    value={draft.totalAmountType}
                    options={[
                        { value: 'inflowsOutflows', label: 'Inflows and Outflows' },
                        { value: 'incomeExpense', label: 'Income and Expense' },
                    ]}
                    onChange={(value) => setDraftValue('totalAmountType', value)}
                />
                <SelectRow
                    title="Transactions Per Page"
                    value={draft.transactionsPerPage}
                    options={['10', '25', '50', '100'].map((value) => ({ value, label: value }))}
                    onChange={(value) => setDraftValue('transactionsPerPage', value)}
                />
                <ToggleRow title="Show Tags" checked={values.showTagsInList} onChange={(showTagsInList) => update({ showTagsInList })} />
                <ToggleRow title="Show Picture Indicator" checked={values.showPictureIndicator} onChange={(showPictureIndicator) => update({ showPictureIndicator })} />
            </MobileListGroup>

            <MobileListGroup title="Transaction Page">
                <SelectRow
                    title="Auto-save Draft"
                    value={draft.autoSaveDraft}
                    options={[
                        { value: 'disabled', label: 'Disabled' },
                        { value: 'enabled', label: 'Enabled' },
                        { value: 'confirmation', label: 'Ask for confirmation' },
                    ]}
                    onChange={(value) => setDraftValue('autoSaveDraft', value)}
                />
                <ToggleRow title="Auto Add Geographic Location" checked={values.autoAddGeolocation} onChange={(autoAddGeolocation) => update({ autoAddGeolocation })} />
                <SelectRow
                    title="Picture Quality"
                    value={draft.pictureQuality}
                    options={['original', 'high', 'medium', 'low'].map((value) => ({ value, label: value }))}
                    onChange={(value) => setDraftValue('pictureQuality', value)}
                />
                <ToggleRow title="Confirm Before Pasting Amount" checked={values.confirmClipboard} onChange={(confirmClipboard) => update({ confirmClipboard })} />
                <ToggleRow title="Auto Upload Picture to AI" checked={values.autoUploadAiPicture} onChange={(autoUploadAiPicture) => update({ autoUploadAiPicture })} />
                <ToggleRow title="Remember Import File Type" checked={values.rememberImportFileType} onChange={(rememberImportFileType) => update({ rememberImportFileType })} />
            </MobileListGroup>

            <MobileListGroup title="Insights Explorer">
                <SelectRow
                    title="Default Date Range"
                    value={draft.insightsDateRange}
                    options={[
                        { value: 'last30', label: 'Last 30 days' },
                        { value: 'last90', label: 'Last 90 days' },
                        { value: 'thisMonth', label: 'This month' },
                        { value: 'thisYear', label: 'This year' },
                    ]}
                    onChange={(value) => setDraftValue('insightsDateRange', value)}
                />
                <ToggleRow title="Show Tags" checked={values.showTagsInInsights} onChange={(showTagsInInsights) => update({ showTagsInInsights })} />
            </MobileListGroup>

            <MobileListGroup title="Other Settings">
                <SelectRow
                    title="Accounts Included in Total Amount"
                    value={draft.accountsInTotal}
                    options={[
                        { value: 'All', label: 'All' },
                        { value: 'Custom', label: 'Custom' },
                    ]}
                    onChange={(value) => setDraftValue('accountsInTotal', value)}
                />
                <SelectRow
                    title="Reconciliation Date Range"
                    value={draft.reconciliationDateRange}
                    options={[
                        { value: 'last30', label: 'Last 30 days' },
                        { value: 'last90', label: 'Last 90 days' },
                        { value: 'thisMonth', label: 'This month' },
                        { value: 'thisYear', label: 'This year' },
                    ]}
                    onChange={(value) => setDraftValue('reconciliationDateRange', value)}
                />
                <SelectRow
                    title="Currency Sort By"
                    value={draft.currencySortBy}
                    options={[
                        { value: 'default', label: 'Default order' },
                        { value: 'name', label: 'Currency name' },
                        { value: 'code', label: 'Currency code' },
                    ]}
                    onChange={(value) => setDraftValue('currencySortBy', value)}
                />
                <MobileRow title="Statistics Settings" to="/statistic/settings" />
            </MobileListGroup>

            <ActionBar onSave={() => { navigate(-1); showSnackbarMessage('Preferences saved'); }} />
        </div>
    );
}

const ACCOUNT_ORDER_KEY = 'folio-account-category-order';

function readAccountOrder(): string[] {
    try {
        const raw = localStorage.getItem(ACCOUNT_ORDER_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as string[];
            if (Array.isArray(parsed) && parsed.length === ACCOUNT_CATEGORIES.length) {
                return parsed;
            }
        }
    } catch {
        // Ignore malformed local order.
    }
    return ACCOUNT_CATEGORIES.map((item) => item.id);
}

export function MobileAccountCategoryOrderPage() {
    const navigate = useNavigate();
    const [order, setOrder] = useState<string[]>(readAccountOrder);
    const ordered = useMemo(
        () => order.map((id) => ACCOUNT_CATEGORIES.find((item) => item.id === id)).filter((item): item is typeof ACCOUNT_CATEGORIES[number] => !!item),
        [order],
    );

    function move(index: number, delta: number): void {
        const target = index + delta;
        if (target < 0 || target >= order.length) {
            return;
        }
        const next = [...order];
        [next[index], next[target]] = [next[target], next[index]];
        setOrder(next);
    }

    function reset(): void {
        setOrder(ACCOUNT_CATEGORIES.map((item) => item.id));
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Drag / reorder account categories">
                {ordered.map((item, index) => (
                    <div key={item.id} className="mobile-row mobile-row--reorder">
                        <span className="mobile-row__text"><span className="mobile-row__title">{item.name}</span></span>
                        <button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move ${item.name} up`}>↑</button>
                        <button type="button" disabled={index === ordered.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${item.name} down`}>↓</button>
                    </div>
                ))}
            </MobileListGroup>
            <Menu
                portal
                align="end"
                panelClassName="mobile-action-panel"
                trigger={({ toggle }) => (
                    <button type="button" className="mobile-menu-trigger" onClick={toggle}>More Actions</button>
                )}
            >
                {(close) => (
                    <button type="button" className="folio-menu__item" onClick={() => { reset(); close(); }}>Reset to Default</button>
                )}
            </Menu>
            <ActionBar onSave={() => {
                localStorage.setItem(ACCOUNT_ORDER_KEY, JSON.stringify(order));
                navigate(-1);
                showSnackbarMessage('Account category order saved');
            }} />
        </div>
    );
}

export function MobileCloudSyncSettingsPage() {
    const [connected, setConnected] = useState(false);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<Record<string, boolean>>({});
    const settingsStore = useSettingsStore();

    useEffect(() => {
        let active = true;
        void getCloudSettings()
            .then((result) => {
                if (!active) return;
                setConnected(result !== false);
                if (Array.isArray(result)) {
                    setSelected(Object.fromEntries(result.map((item: ApplicationCloudSetting) => [item.settingKey, item.settingValue === 'true' || item.settingValue === '1'])));
                }
            })
            .catch(() => undefined)
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    function collect(): ApplicationCloudSetting[] {
        return Object.entries(selected)
            .filter(([, enabled]) => enabled)
            .map(([settingKey]) => ({ settingKey, settingValue: 'true' }));
    }

    function persist(): void {
        const next = { ...selected };
        next.showAddTransactionButtonInDesktopNavbar = settingsStore.showAddTransactionButtonInDesktopNavbar;
        next.showInsightsExplorerButtonInDesktopNavbar = settingsStore.showInsightsExplorerButtonInDesktopNavbar;
        next.totalAmountExcludeAccountIds = settingsStore.excludedAccountIdsInTotal.length > 0;
        setSelected(next);
    }

    function sync(): void {
        void updateCloudSettings({ settings: collect(), fullUpdate: false })
            .then(() => {
                setConnected(true);
                showSnackbarMessage('Settings sync updated');
            })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to update settings sync'));
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Status">
                <MobileRow title="Settings Sync" after={loading ? '…' : connected ? 'Enabled' : 'Disabled'} chevron={false} />
            </MobileListGroup>
            <MobileListGroup title="Synchronized Settings">
                {CLOUD_SETTING_KEYS.map((item) => (
                    <ToggleRow
                        key={item.key}
                        title={item.name}
                        checked={!!selected[item.key]}
                        onChange={(value) => setSelected((current) => ({ ...current, [item.key]: value }))}
                    />
                ))}
            </MobileListGroup>
            <Menu
                portal
                align="end"
                panelClassName="mobile-action-panel"
                trigger={({ toggle }) => <button type="button" className="mobile-menu-trigger" onClick={toggle}>More Actions</button>}
            >
                {(close) => (
                    <>
                        <button type="button" className="folio-menu__item" onClick={() => { setSelected(Object.fromEntries(CLOUD_SETTING_KEYS.map((item) => [item.key, true]))); close(); }}>Select All</button>
                        <button type="button" className="folio-menu__item" onClick={() => { setSelected({}); close(); }}>Select None</button>
                        <button type="button" className="folio-menu__item" onClick={() => { setSelected((current) => Object.fromEntries(CLOUD_SETTING_KEYS.map((item) => [item.key, !current[item.key]]))); close(); }}>Invert Selection</button>
                    </>
                )}
            </Menu>
            <MobileListGroup>
                <button type="button" className="mobile-row" onClick={() => { persist(); sync(); }}>
                    <span className="mobile-row__text"><span className="mobile-row__title">{connected ? 'Update Synchronized Settings' : 'Enable Settings Sync'}</span></span>
                    <MdiIcon path={mdiCloudOutline} size={20} className="mobile-row__chevron" />
                </button>
                {connected && (
                    <button
                        type="button"
                        className="mobile-row"
                        onClick={() => {
                            void disableCloudSettings().then(() => { setConnected(false); showSnackbarMessage('Settings sync disabled'); });
                        }}
                    >
                        <span className="mobile-row__text"><span className="mobile-row__title">Disable</span></span>
                        <MdiIcon path={mdiDeleteOutline} size={20} className="mobile-row__chevron" />
                    </button>
                )}
            </MobileListGroup>
        </div>
    );
}

function formatBytes(bytes: number): string {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / 1024 ** index).toFixed(2)} ${units[index]}`;
}

export function MobileBrowserCacheSettingsPage() {
    const navigate = useNavigate();
    const [values, update] = useMobileSettings();
    const [statistics, setStatistics] = useState<BrowserCacheStatistics | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        let active = true;
        loadBrowserCacheStatistics()
            .then((result) => { if (active) setStatistics(result); })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load cache statistics'));
        return () => { active = false; };
    }, []);

    async function clearCaches(): Promise<void> {
        if (refreshing) return;
        setRefreshing(true);
        try {
            await clearAllBrowserCaches();
            setStatistics(null);
            showSnackbarMessage('File cache cleared');
            const result = await loadBrowserCacheStatistics();
            setStatistics(result);
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to clear file cache');
        } finally {
            setRefreshing(false);
        }
    }

    function saveExpirations(): void {
        update({
            pictureCacheExpiration: values.pictureCacheExpiration,
            exchangeRateCacheExpiration: values.exchangeRateCacheExpiration,
        });
        const seconds = Number(values.pictureCacheExpiration) * 86400;
        if (Number.isFinite(seconds) && seconds > 0) {
            updateTransactionPictureCacheExpiration(seconds);
            updateMapCacheExpiration(seconds);
        }
        showSnackbarMessage('Cache settings saved');
        navigate(-1);
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="File Cache">
                <MobileRow title="Used storage" after={refreshing ? '…' : formatBytes(statistics?.totalCacheSize ?? 0)} chevron={false} />
                <MobileRow title="Application Code" after={formatBytes(statistics?.codeCacheSize ?? 0)} chevron={false} />
                <MobileRow title="Resource Files" after={formatBytes(statistics?.assetsCacheSize ?? 0)} chevron={false} />
                <MobileRow title="Map Data" after={formatBytes(statistics?.mapCacheSize ?? 0)} chevron={false} />
                <MobileRow title="Transaction Pictures" after={formatBytes(statistics?.transactionPictureCacheSize ?? 0)} chevron={false} />
                <MobileRow title="User Avatars" after={formatBytes(statistics?.userAvatarCacheSize ?? 0)} chevron={false} />
                <MobileRow title="Custom Icons" after={formatBytes(statistics?.customIconCacheSize ?? 0)} chevron={false} />
            </MobileListGroup>
            <MobileListGroup title="Cache Expiration Time">
                <SelectRow
                    title="Transaction Pictures"
                    value={values.pictureCacheExpiration}
                    options={[
                        { value: '7', label: '7 Days' },
                        { value: '30', label: '30 Days' },
                        { value: '90', label: '90 Days' },
                    ]}
                    onChange={(pictureCacheExpiration) => update({ pictureCacheExpiration })}
                />
                <SelectRow
                    title="Exchange Rates Data"
                    value={values.exchangeRateCacheExpiration}
                    options={[
                        { value: 'disabled', label: 'Disable Cache' },
                        { value: '1', label: '1 Day' },
                        { value: '7', label: '7 Days' },
                    ]}
                    onChange={(exchangeRateCacheExpiration) => update({ exchangeRateCacheExpiration })}
                />
            </MobileListGroup>
            <Menu
                portal
                align="end"
                panelClassName="mobile-action-panel"
                trigger={({ toggle }) => <button type="button" className="mobile-menu-trigger" onClick={toggle}>More Actions</button>}
            >
                {(close) => (
                    <button type="button" className="folio-menu__item" onClick={() => { close(); void clearCaches(); }}>Clear File Cache</button>
                )}
            </Menu>
            <ActionBar onSave={saveExpirations} />
        </div>
    );
}

export function MobileApplicationLockPage() {
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const appLocked = useSettingsStore((state) => state.appLocked);
    const setAppLocked = useSettingsStore((state) => state.setAppLocked);
    const [pin, setPin] = useState('');
    const [sheet, setSheet] = useState<'enable' | 'disable' | null>(null);
    const [webAuthnSupported, setWebAuthnSupported] = useState(false);
    const [webAuthnEnabled, setWebAuthnEnabled] = useState(() => getApplicationSettings().applicationLockWebAuthn);

    useEffect(() => {
        void isWebAuthnCompletelySupported().then(setWebAuthnSupported);
    }, []);

    function resetPin(): void {
        setSheet(null);
        setPin('');
    }

    function confirm(): void {
        if (pin.length !== 6) {
            showSnackbarMessage('Invalid PIN code');
            return;
        }

        if (sheet === 'enable') {
            const username = user?.username;

            if (!username) {
                showSnackbarMessage('An error occurred');
                return;
            }

            try {
                encryptToken(username, pin);
                updateApplicationSettingsValue('applicationLock', true);
                setAppLocked(true);
                clearWebAuthnConfig();
                updateApplicationSettingsValue('applicationLockWebAuthn', false);
                setWebAuthnEnabled(false);
                showSnackbarMessage('Application lock enabled');
            } catch {
                showSnackbarMessage('Failed to enable application lock');
            }
        } else if (isCorrectPinCode(pin)) {
            try {
                decryptToken();
                updateApplicationSettingsValue('applicationLock', false);
                setAppLocked(false);
                clearWebAuthnConfig();
                updateApplicationSettingsValue('applicationLockWebAuthn', false);
                setWebAuthnEnabled(false);
                showSnackbarMessage('Application lock disabled');
            } catch {
                showSnackbarMessage('Failed to disable application lock');
            }
        } else {
            showSnackbarMessage('Incorrect PIN code');
            setPin('');
            return;
        }

        resetPin();
    }

    async function toggleWebAuthn(enabled: boolean): Promise<void> {
        if (!enabled) {
            clearWebAuthnConfig();
            updateApplicationSettingsValue('applicationLockWebAuthn', false);
            setWebAuthnEnabled(false);
            return;
        }

        const lockState = getUserAppLockState();

        if (!lockState || !user) {
            showSnackbarMessage('Enable application lock first');
            return;
        }

        try {
            const credential = await registerWebAuthnCredential(lockState, user);
            saveWebAuthnConfig(credential.id);
            updateApplicationSettingsValue('applicationLockWebAuthn', true);
            setWebAuthnEnabled(true);
            showSnackbarMessage('WebAuthn enabled');
        } catch {
            showSnackbarMessage('WebAuthn registration failed or was cancelled');
        }
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Application Lock">
                <MobileRow title="Status" after={appLocked ? 'Enabled' : 'Disabled'} chevron={false} />
                {appLocked && <MobileRow title="Unlock with PIN Code" after="Enabled" chevron={false} />}
                {appLocked && webAuthnSupported && (
                    <ToggleRow
                        title="Unlock with WebAuthn"
                        checked={webAuthnEnabled}
                        onChange={(value) => void toggleWebAuthn(value)}
                    />
                )}
                <button
                    type="button"
                    className="mobile-row"
                    onClick={() => (appLocked ? setSheet('disable') : setSheet('enable'))}
                >
                    <span className="mobile-row__icon"><MdiIcon path={mdiLockOutline} size={22} /></span>
                    <span className="mobile-row__text"><span className="mobile-row__title">{appLocked ? 'Disable' : 'Enable'}</span></span>
                </button>
            </MobileListGroup>

            {sheet && (
                <div className="mobile-confirm" role="dialog" aria-modal="true">
                    <div className="mobile-confirm__box">
                        <strong>{sheet === 'enable' ? 'New PIN Code' : 'Current PIN Code'}</strong>
                        <p>
                            {sheet === 'enable'
                                ? 'This PIN encrypts your local session token. You need it every time you open the app. If lost, you will need to log in again.'
                                : 'Your current PIN code is required to disable application lock.'}
                        </p>
                        <input
                            className="folio-input"
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            value={pin}
                            onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
                        />
                        <div className="mobile-confirm__actions">
                            <button type="button" onClick={resetPin}>Cancel</button>
                            <button type="button" onClick={confirm}>Confirm</button>
                        </div>
                    </div>
                </div>
            )}

            <ActionBar onSave={() => navigate(-1)} />
        </div>
    );
}
