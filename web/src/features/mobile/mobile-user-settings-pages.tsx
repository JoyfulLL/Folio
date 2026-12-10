import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { listAccounts } from '@/api/accounts';
import type { AccountInfoResponse, UserProfileResponse } from '@/api/types';
import {
    clearAllData,
    clearTransactions,
    exportData,
    getDataStatistics,
    twoFactorDisable,
    twoFactorEnableConfirm,
    twoFactorEnableRequest,
    twoFactorRecoveryRegenerate,
    twoFactorStatus,
} from '@/api/settings';
import { getUserProfile, updateUserProfile, type UserProfileUpdateRequest } from '@/api/users';
import { useAuthStore } from '@/stores/auth';
import { MobileListGroup, MobileRow } from '@/features/mobile/mobile-ui';
import { MobileAccountSelector } from '@/features/mobile/mobile-account-selector';
import { ActionBar, SelectRow } from '@/features/mobile/mobile-settings-detail-pages';
import { mdiCheck, mdiChevronRight, mdiDownload, mdiTrashCanOutline } from '@mdi/js';

interface ProfileForm {
    nickname: string;
    email: string;
    password: string;
    oldPassword: string;
    defaultAccountId: string;
    language: string;
    currency: string;
    firstDayOfWeek: string;
    fiscalYearStart: string;
    calendarDisplayType: string;
    dateDisplayType: string;
    longDateFormat: string;
    shortDateFormat: string;
    longTimeFormat: string;
    shortTimeFormat: string;
    fiscalYearFormat: string;
    currencyDisplayType: string;
    numeralSystem: string;
    digitGroupingSymbol: string;
    digitGrouping: string;
    decimalSeparator: string;
    coordinateDisplayType: string;
    expenseAmountColor: string;
    incomeAmountColor: string;
    creditCardNotificationInterval: string;
}

const LANGUAGE_OPTIONS = [
    { value: 'en', label: 'English' },
    { value: 'zh_CN', label: '简体中文' },
    { value: 'ja_JP', label: '日本語' },
];

const CURRENCY_OPTIONS = [
    { value: 'CNY', label: 'CNY - Chinese Yuan' },
    { value: 'USD', label: 'USD - US Dollar' },
    { value: 'JPY', label: 'JPY - Japanese Yen' },
    { value: 'EUR', label: 'EUR - Euro' },
];

const WEEK_OPTIONS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    .map((label, index) => ({ value: String(index), label }));

const MONTH_OPTIONS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    .map((label, index) => ({ value: String(index + 1), label }));

function profileToForm(profile: UserProfileResponse): ProfileForm {
    return {
        nickname: profile.nickname ?? '',
        email: profile.email ?? '',
        password: '',
        oldPassword: '',
        defaultAccountId: profile.defaultAccountId ?? '0',
        language: String(profile.language ?? 0),
        currency: profile.defaultCurrency ?? 'CNY',
        firstDayOfWeek: String(profile.firstDayOfWeek ?? 0),
        fiscalYearStart: String(profile.fiscalYearStart ?? 1),
        calendarDisplayType: String(profile.calendarDisplayType ?? 0),
        dateDisplayType: String(profile.dateDisplayType ?? 0),
        longDateFormat: String(profile.longDateFormat ?? 0),
        shortDateFormat: String(profile.shortDateFormat ?? 0),
        longTimeFormat: String(profile.longTimeFormat ?? 0),
        shortTimeFormat: String(profile.shortTimeFormat ?? 0),
        fiscalYearFormat: String(profile.fiscalYearFormat ?? 0),
        currencyDisplayType: String(profile.currencyDisplayType ?? 0),
        numeralSystem: String(profile.numeralSystem ?? 0),
        digitGroupingSymbol: String(profile.digitGroupingSymbol ?? 0),
        digitGrouping: String(profile.digitGrouping ?? 0),
        decimalSeparator: String(profile.decimalSeparator ?? 0),
        coordinateDisplayType: String(profile.coordinateDisplayType ?? 0),
        expenseAmountColor: String(profile.expenseAmountColor ?? 0),
        incomeAmountColor: String(profile.incomeAmountColor ?? 0),
        creditCardNotificationInterval: String(profile.creditCardNotificationInterval ?? 60),
    };
}

function findAccountPath(accounts: AccountInfoResponse[], id: string, parentName = ''): string {
    for (const account of accounts) {
        const label = parentName ? `${parentName} › ${account.name}` : account.name;
        if (account.id === id) {
            return label;
        }
        const childPath = findAccountPath(account.subAccounts ?? [], id, label);
        if (childPath) {
            return childPath;
        }
    }
    return '';
}

function formToPayload(form: ProfileForm): UserProfileUpdateRequest {
    const numeric = (value: string): number => Number(value || 0);
    const payload: UserProfileUpdateRequest = {
        nickname: form.nickname,
        email: form.email,
        defaultAccountId: form.defaultAccountId,
        language: form.language,
        defaultCurrency: form.currency,
        firstDayOfWeek: numeric(form.firstDayOfWeek),
        fiscalYearStart: numeric(form.fiscalYearStart),
        calendarDisplayType: numeric(form.calendarDisplayType),
        dateDisplayType: numeric(form.dateDisplayType),
        longDateFormat: numeric(form.longDateFormat),
        shortDateFormat: numeric(form.shortDateFormat),
        longTimeFormat: numeric(form.longTimeFormat),
        shortTimeFormat: numeric(form.shortTimeFormat),
        fiscalYearFormat: numeric(form.fiscalYearFormat),
        currencyDisplayType: numeric(form.currencyDisplayType),
        numeralSystem: numeric(form.numeralSystem),
        digitGroupingSymbol: numeric(form.digitGroupingSymbol),
        digitGrouping: numeric(form.digitGrouping),
        decimalSeparator: numeric(form.decimalSeparator),
        coordinateDisplayType: numeric(form.coordinateDisplayType),
        expenseAmountColor: numeric(form.expenseAmountColor),
        incomeAmountColor: numeric(form.incomeAmountColor),
        creditCardNotificationInterval: numeric(form.creditCardNotificationInterval),
    };
    if (form.password) {
        payload.password = form.password;
        payload.oldPassword = form.oldPassword;
    }
    return payload;
}

function MobileInputRow({ title, value, onChange, type = 'text', inputMode }: {
    title: string;
    value: string;
    onChange: (value: string) => void;
    type?: string;
    inputMode?: 'text' | 'numeric' | 'decimal';
}) {
    return (
        <label className="mobile-row mobile-row--input">
            <span className="mobile-row__text"><span className="mobile-row__title">{title}</span></span>
            <input type={type} inputMode={inputMode} value={value} onChange={(event) => onChange(event.target.value)} />
        </label>
    );
}

export function MobileUserProfilePage() {
    const navigate = useNavigate();
    const auth = useAuthStore();
    const [loading, setLoading] = useState(true);
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [form, setForm] = useState<ProfileForm | null>(null);
    const [showAccountSelector, setShowAccountSelector] = useState(false);

    useEffect(() => {
        let active = true;
        void Promise.all([getUserProfile(), listAccounts({ visibleOnly: true })])
            .then(([profile, accountList]) => {
                if (!active) return;
                setForm(profileToForm(profile));
                setAccounts(accountList);
            })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Unable to load profile'))
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    function setField<K extends keyof ProfileForm>(field: K, value: ProfileForm[K]): void {
        setForm((current) => (current ? { ...current, [field]: value } : current));
    }

    async function save(): Promise<void> {
        if (!form) return;
        try {
            const response = await updateUserProfile(formToPayload(form));
            auth.applySession({
                token: response.newToken ?? auth.token ?? '',
                need2FA: false,
                user: response.user ?? auth.user ?? undefined,
            });
            showSnackbarMessage('User profile saved');
            navigate(-1);
        } catch (error: unknown) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Unable to save profile');
        }
    }

    if (loading || !form) {
        return <div className="mobile-page-content mobile-settings-detail"><MobileListGroup title="User Profile"><MobileRow title="Loading…" chevron={false} /></MobileListGroup></div>;
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Basic Information">
                <MobileInputRow title="Nickname" value={form.nickname} onChange={(value) => setField('nickname', value)} />
                <MobileInputRow title="E-mail" value={form.email} onChange={(value) => setField('email', value)} type="email" />
            </MobileListGroup>
            <MobileListGroup title="Password">
                <MobileInputRow title="Old Password" value={form.oldPassword} onChange={(value) => setField('oldPassword', value)} type="password" />
                <MobileInputRow title="New Password" value={form.password} onChange={(value) => setField('password', value)} type="password" />
            </MobileListGroup>
            <MobileListGroup title="Transaction Settings">
                <button
                    type="button"
                    className="mobile-row mobile-row--stacked"
                    onClick={() => setShowAccountSelector(true)}
                >
                    <span className="mobile-row__text">
                        <span className="mobile-row__header">Default Account</span>
                        <span className="mobile-row__value">
                            {form.defaultAccountId === '0'
                                ? 'Unspecified'
                                : findAccountPath(accounts, form.defaultAccountId) || 'Unspecified'}
                        </span>
                    </span>
                    <MdiIcon path={mdiChevronRight} size={18} className="mobile-row__chevron" />
                </button>
                <SelectRow stacked title="Language" value={form.language} options={LANGUAGE_OPTIONS} onChange={(value) => setField('language', value)} />
                <SelectRow stacked title="Default Currency" value={form.currency} options={CURRENCY_OPTIONS} onChange={(value) => setField('currency', value)} />
                <SelectRow stacked title="First Day of Week" value={form.firstDayOfWeek} options={WEEK_OPTIONS} onChange={(value) => setField('firstDayOfWeek', value)} />
                <SelectRow stacked title="Fiscal Year Start" value={form.fiscalYearStart} options={MONTH_OPTIONS} onChange={(value) => setField('fiscalYearStart', value)} />
                <SelectRow stacked
                    title="Credit Card Notification Interval"
                    value={form.creditCardNotificationInterval}
                    options={[
                        { value: '15', label: '15 Minutes' },
                        { value: '30', label: '30 Minutes' },
                        { value: '60', label: '1 Hour' },
                        { value: '180', label: '3 Hours' },
                    ]}
                    onChange={(value) => setField('creditCardNotificationInterval', value)}
                />
            </MobileListGroup>
            <MobileListGroup title="Display Settings">
                <SelectRow stacked
                    title="Calendar Display Type"
                    value={form.calendarDisplayType}
                    options={[{ value: '0', label: 'Solar' }, { value: '1', label: 'Lunar' }]}
                    onChange={(value) => setField('calendarDisplayType', value)}
                />
                <SelectRow stacked
                    title="Date Display Type"
                    value={form.dateDisplayType}
                    options={[{ value: '0', label: 'YYYY/MM/DD' }, { value: '1', label: 'DD/MM/YYYY' }]}
                    onChange={(value) => setField('dateDisplayType', value)}
                />
                <SelectRow stacked
                    title="Number System"
                    value={form.numeralSystem}
                    options={[
                        { value: '0', label: 'Arabic' },
                        { value: '1', label: 'Devanagari' },
                        { value: '2', label: 'Bengali' },
                        { value: '3', label: 'Chinese Financial' },
                    ]}
                    onChange={(value) => setField('numeralSystem', value)}
                />
                <SelectRow stacked
                    title="Currency Display"
                    value={form.currencyDisplayType}
                    options={[{ value: '0', label: 'Symbol' }, { value: '1', label: 'Code' }, { value: '2', label: 'Symbol and Name' }]}
                    onChange={(value) => setField('currencyDisplayType', value)}
                />
                <SelectRow stacked
                    title="Expense Amount Color"
                    value={form.expenseAmountColor}
                    options={[{ value: '0', label: 'Red' }, { value: '1', label: 'Green' }, { value: '2', label: 'Default' }]}
                    onChange={(value) => setField('expenseAmountColor', value)}
                />
                <SelectRow stacked
                    title="Income Amount Color"
                    value={form.incomeAmountColor}
                    options={[{ value: '0', label: 'Green' }, { value: '1', label: 'Red' }, { value: '2', label: 'Default' }]}
                    onChange={(value) => setField('incomeAmountColor', value)}
                />
            </MobileListGroup>
            <MobileAccountSelector
                show={showAccountSelector}
                onClose={() => setShowAccountSelector(false)}
                accounts={accounts}
                selectedIds={form.defaultAccountId === '0' ? [] : [form.defaultAccountId]}
                onSelect={(ids) => setField('defaultAccountId', ids[0] ?? '0')}
                mode="single"
                title="Select Account"
            />
            <ActionBar onSave={() => void save()} />
        </div>
    );
}

export function MobileDataManagementPage() {
    const navigate = useNavigate();
    const [statistics, setStatistics] = useState<Record<string, string> | null>(null);

    useEffect(() => {
        void getDataStatistics()
            .then((result) => setStatistics(result as unknown as Record<string, string>))
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Unable to load data statistics'));
    }, []);

    async function download(format: 'csv' | 'tsv'): Promise<void> {
        try {
            const blob = await exportData(format);
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `folio-export.${format}`;
            anchor.click();
            URL.revokeObjectURL(url);
            showSnackbarMessage(`Exported ${format.toUpperCase()}`);
        } catch (error: unknown) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Export failed');
        }
    }

    const labels: Array<[string, string]> = [
        ['totalAccountCount', 'Accounts'],
        ['totalTransactionCategoryCount', 'Categories'],
        ['totalTransactionTagCount', 'Tags'],
        ['totalTransactionCount', 'Transactions'],
        ['totalTransactionPictureCount', 'Transaction Pictures'],
        ['totalExplorationCount', 'Explorations'],
        ['totalTransactionTemplateCount', 'Templates'],
        ['totalScheduledTransactionCount', 'Scheduled Transactions'],
        ['totalCustomIconCount', 'Custom Icons'],
        ['totalImportPresetCount', 'Import Presets'],
    ];

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Data Statistics">
                {labels.map(([key, label]) => (
                    <MobileRow key={key} title={label} after={statistics?.[key] ?? '-'} chevron={false} />
                ))}
            </MobileListGroup>
            <MobileListGroup title="Export">
                <button type="button" className="mobile-row" onClick={() => void download('csv')}>
                    <span className="mobile-row__icon"><MdiIcon path={mdiDownload} size={22} /></span>
                    <span className="mobile-row__text"><span className="mobile-row__title">Export CSV</span></span>
                </button>
                <button type="button" className="mobile-row" onClick={() => void download('tsv')}>
                    <span className="mobile-row__icon"><MdiIcon path={mdiDownload} size={22} /></span>
                    <span className="mobile-row__text"><span className="mobile-row__title">Export TSV</span></span>
                </button>
            </MobileListGroup>
            <MobileListGroup title="Data Management">
                <MobileRow title="Transaction Categories" to="/category/list" />
                <MobileRow title="Transaction Tags" to="/tag/list" />
                <MobileRow title="Tag Groups" to="/tag/group/list" />
                <MobileRow title="Transaction Templates" to="/template/list" />
                <MobileRow title="Scheduled Transactions" to="/schedule/list" />
                <MobileRow title="Import Presets" to="/presets/import/list" />
                <MobileRow title="Custom Icons" to="/custom_icon/list" />
            </MobileListGroup>
            <MobileListGroup title="Clear Data">
                <button
                    type="button"
                    className="mobile-row mobile-row--danger"
                    onClick={() => {
                        const password = window.prompt('Enter your password to clear all transactions') ?? '';
                        if (!password) return;
                        void clearTransactions({ password }).then(() => showSnackbarMessage('Transactions cleared'));
                    }}
                >
                    <span className="mobile-row__icon"><MdiIcon path={mdiTrashCanOutline} size={22} /></span>
                    <span className="mobile-row__text"><span className="mobile-row__title">Clear All Transactions</span></span>
                </button>
                <button
                    type="button"
                    className="mobile-row mobile-row--danger"
                    onClick={() => {
                        const password = window.prompt('Enter your password to clear all data') ?? '';
                        if (!password) return;
                        void clearAllData({ password }).then(() => showSnackbarMessage('All data cleared'));
                    }}
                >
                    <span className="mobile-row__icon"><MdiIcon path={mdiTrashCanOutline} size={22} /></span>
                    <span className="mobile-row__text"><span className="mobile-row__title">Clear All Data</span></span>
                </button>
            </MobileListGroup>
            <ActionBar onSave={() => navigate(-1)} />
        </div>
    );
}

export function MobileTwoFactorAuthPage() {
    const navigate = useNavigate();
    const [enabled, setEnabled] = useState<boolean | null>(null);
    const [secret, setSecret] = useState('');
    const [passcode, setPasscode] = useState('');
    const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

    useEffect(() => {
        void twoFactorStatus()
            .then((result) => setEnabled(result.enable))
            .catch(() => setEnabled(false));
    }, []);

    function requestEnable(): void {
        void twoFactorEnableRequest()
            .then((result) => {
                setSecret(result.secret);
                showSnackbarMessage('Scan the secret with your authenticator app');
            })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Unable to start 2FA setup'));
    }

    function confirmEnable(): void {
        if (!secret || passcode.length !== 6) {
            showSnackbarMessage('Enter the 6-digit passcode');
            return;
        }
        void twoFactorEnableConfirm({ secret, passcode })
            .then((result) => {
                setRecoveryCodes(result.recoveryCodes);
                setEnabled(true);
                setSecret('');
                setPasscode('');
                showSnackbarMessage('Two-factor authentication enabled');
            })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Invalid passcode'));
    }

    function disable(): void {
        const password = window.prompt('Enter your password to disable two-factor authentication') ?? '';
        if (!password) return;
        void twoFactorDisable({ password })
            .then(() => { setEnabled(false); setRecoveryCodes([]); showSnackbarMessage('Two-factor authentication disabled'); })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Unable to disable 2FA'));
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Two-Factor Authentication">
                <MobileRow title="Status" after={enabled === null ? '…' : enabled ? 'Enabled' : 'Disabled'} chevron={false} />
                {!enabled && <button type="button" className="mobile-row" onClick={requestEnable}><span className="mobile-row__text"><span className="mobile-row__title">Enable</span></span><MdiIcon path={mdiChevronRight} size={18} className="mobile-row__chevron" /></button>}
                {enabled && <button type="button" className="mobile-row" onClick={disable}><span className="mobile-row__text"><span className="mobile-row__title">Disable</span></span><MdiIcon path={mdiChevronRight} size={18} className="mobile-row__chevron" /></button>}
                {enabled && (
                    <button
                        type="button"
                        className="mobile-row"
                        onClick={() => {
                            const password = window.prompt('Enter your password to regenerate recovery codes') ?? '';
                            if (!password) return;
                            void twoFactorRecoveryRegenerate({ password })
                                .then((result) => { setRecoveryCodes(result.recoveryCodes); showSnackbarMessage('Recovery codes regenerated'); });
                        }}
                    >
                        <span className="mobile-row__text"><span className="mobile-row__title">Regenerate Recovery Codes</span></span>
                        <MdiIcon path={mdiChevronRight} size={18} className="mobile-row__chevron" />
                    </button>
                )}
            </MobileListGroup>
            {secret && (
                <MobileListGroup title="Verify Setup">
                    <div className="mobile-code-block">{secret}</div>
                    <MobileInputRow title="Passcode" value={passcode} onChange={setPasscode} inputMode="numeric" />
                    <button type="button" className="mobile-row" onClick={confirmEnable}>
                        <span className="mobile-row__icon"><MdiIcon path={mdiCheck} size={22} /></span>
                        <span className="mobile-row__text"><span className="mobile-row__title">Confirm</span></span>
                    </button>
                </MobileListGroup>
            )}
            {recoveryCodes.length > 0 && (
                <MobileListGroup title="Recovery Codes">
                    <div className="mobile-code-block">{recoveryCodes.join('\n')}</div>
                </MobileListGroup>
            )}
            <ActionBar onSave={() => navigate(-1)} />
        </div>
    );
}
