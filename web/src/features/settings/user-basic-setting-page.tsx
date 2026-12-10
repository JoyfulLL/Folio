import { useEffect, useRef, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSelect } from '@/features/settings/settings-controls';
import { AccountSelect } from '@/features/transactions/account-select';
import { ApiError } from '@/api/client';
import { listAccounts } from '@/api/accounts';
import { removeAvatar as removeAvatarRequest, updateAvatar as updateAvatarRequest, getUserProfile, updateUserProfile, type UserProfileUpdateRequest } from '@/api/users';
import { resolveBackendAssetUrl } from '@/lib/web';
import { deleteUserAvatarCacheEntry } from '@/lib/cache';
import { SUPPORTED_IMAGE_EXTENSIONS } from '@/consts/file';
import type { AccountInfoResponse, UserProfileResponse } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import {
    mdiAccount,
    mdiAccountEditOutline,
    mdiCheckCircleOutline,
    mdiCloseCircleOutline,
} from '@mdi/js';

interface ProfileForm {
    nickname: string;
    email: string;
    defaultAccount: string;
    useLastReconciledTime: string;
    editableRange: string;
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
    currencyDisplayMode: string;
    numeralSystem: string;
    digitGrouping: string;
    digitGroupingSymbol: string;
    decimalSeparator: string;
    coordinateDisplayType: string;
    expenseAmountColor: string;
    incomeAmountColor: string;
    creditCardNotificationInterval: string;
}

const INITIAL_PROFILE: ProfileForm = {
    nickname: '',
    email: '',
    defaultAccount: '0',
    useLastReconciledTime: 'enabled',
    editableRange: 'all',
    language: 'en',
    currency: 'USD',
    firstDayOfWeek: 'sunday',
    fiscalYearStart: '1',
    calendarDisplayType: 'solar',
    dateDisplayType: 'yyyymmdd',
    longDateFormat: 'mmmm d, yyyy',
    shortDateFormat: 'm/d/yyyy',
    longTimeFormat: 'HH:mm:ss',
    shortTimeFormat: 'HH:mm',
    fiscalYearFormat: 'fy',
    currencyDisplayMode: 'symbol',
    numeralSystem: 'arabic',
    digitGrouping: 'grouping3',
    digitGroupingSymbol: 'comma',
    decimalSeparator: 'dot',
    coordinateDisplayType: 'decimal',
    expenseAmountColor: 'red',
    incomeAmountColor: 'green',
    creditCardNotificationInterval: '60',
};

const OPTIONS: Record<string, Array<{ value: string; label: string }>> = {
    enableDisable: [
        { value: 'enabled', label: 'Enabled' },
        { value: 'disabled', label: 'Disabled' },
    ],
    editableRange: [
        { value: 'all', label: 'All' },
        { value: 'oneYear', label: 'Within one year' },
        { value: 'oneMonth', label: 'Within one month' },
    ],
    languages: [
        { value: 'en', label: 'English' },
        { value: 'zh_CN', label: '简体中文' },
        { value: 'ja_JP', label: '日本語' },
    ],
    currencies: [
        { value: 'JPY', label: 'JPY - Japanese Yen' },
        { value: 'USD', label: 'USD - US Dollar' },
        { value: 'EUR', label: 'EUR - Euro' },
        { value: 'CNY', label: 'CNY - Chinese Yuan' },
        { value: 'KRW', label: 'KRW - South Korean Won' },
    ],
    weekDays: [
        { value: 'sunday', label: 'Sunday' },
        { value: 'monday', label: 'Monday' },
        { value: 'tuesday', label: 'Tuesday' },
        { value: 'wednesday', label: 'Wednesday' },
        { value: 'thursday', label: 'Thursday' },
        { value: 'friday', label: 'Friday' },
        { value: 'saturday', label: 'Saturday' },
    ],
    fiscalYearStart: Array.from({ length: 12 }, (_, index) => ({
        value: String(index + 1),
        label: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][index] ?? String(index + 1),
    })),
    calendarDisplayTypes: [
        { value: 'solar', label: 'Solar calendar' },
        { value: 'lunar', label: 'Lunar calendar' },
    ],
    dateDisplayTypes: [
        { value: 'yyyymmdd', label: '2026/12/07' },
        { value: 'ddmmyyyy', label: '07/12/2026' },
    ],
    longDateFormats: [
        { value: 'mmmm d, yyyy', label: 'December 7, 2026' },
        { value: 'dddd, mmmm d, yyyy', label: 'Monday, December 7, 2026' },
    ],
    shortDateFormats: [
        { value: 'm/d/yyyy', label: '12/7/2026' },
        { value: 'd/m/yyyy', label: '7/12/2026' },
    ],
    longTimeFormats: [
        { value: 'HH:mm:ss', label: '21:30:45' },
        { value: 'h:mm:ss A', label: '9:30:45 PM' },
    ],
    shortTimeFormats: [
        { value: 'HH:mm', label: '21:30' },
        { value: 'h:mm A', label: '9:30 PM' },
    ],
    fiscalYearFormats: [
        { value: 'fy', label: 'FY2026' },
        { value: 'year', label: '2026' },
    ],
    currencyDisplayModes: [
        { value: 'symbol', label: 'Symbol (¥1,000)' },
        { value: 'code', label: 'Code (JPY 1,000)' },
        { value: 'symbolAndName', label: 'Symbol and name (¥ Japanese Yen 1,000)' },
    ],
    numeralSystems: [
        { value: 'arabic', label: 'Arabic numerals' },
        { value: 'devanagari', label: 'Devanagari numerals' },
        { value: 'bengali', label: 'Bengali numerals' },
        { value: 'chineseFinancial', label: 'Chinese financial numerals' },
    ],
    digitGroupings: [
        { value: 'grouping3', label: '1,000,000' },
        { value: 'none', label: '1000000' },
        { value: 'grouping2', label: '10,00,000' },
    ],
    digitGroupingSymbols: [
        { value: 'comma', label: ',' },
        { value: 'dot', label: '.' },
        { value: 'apostrophe', label: "'" },
        { value: 'space', label: 'Space' },
    ],
    decimalSeparators: [
        { value: 'dot', label: '.' },
        { value: 'comma', label: ',' },
    ],
    coordinateDisplayTypes: [
        { value: 'decimal', label: 'Decimal degrees (35.6762, 139.6503)' },
        { value: 'dms', label: 'Degrees, minutes, seconds (35°40\'34"N, 139°39\'1"E)' },
    ],
    expenseAmountColors: [
        { value: 'red', label: 'Red' },
        { value: 'green', label: 'Green' },
        { value: 'default', label: 'Default' },
    ],
    incomeAmountColors: [
        { value: 'green', label: 'Green' },
        { value: 'red', label: 'Red' },
        { value: 'default', label: 'Default' },
    ],
    creditCardNotificationIntervals: [
        { value: '15', label: '15 Minutes' },
        { value: '30', label: '30 Minutes' },
        { value: '60', label: '1 Hour' },
        { value: '180', label: '3 Hours' },
        { value: '360', label: '6 Hours' },
        { value: '720', label: '12 Hours' },
    ],
};

const WEEK_DAY_VALUES: Record<string, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
};

const CALENDAR_DISPLAY_TYPES: Record<string, number> = { solar: 1, lunar: 3 };
const DATE_DISPLAY_TYPES: Record<string, number> = { yyyymmdd: 1, ddmmyyyy: 1 };
const LONG_DATE_FORMATS: Record<string, number> = { 'mmmm d, yyyy': 2, 'dddd, mmmm d, yyyy': 2 };
const SHORT_DATE_FORMATS: Record<string, number> = { 'm/d/yyyy': 2, 'd/m/yyyy': 3 };
const LONG_TIME_FORMATS: Record<string, number> = { 'HH:mm:ss': 1, 'h:mm:ss A': 3 };
const SHORT_TIME_FORMATS: Record<string, number> = { 'HH:mm': 1, 'h:mm A': 3 };
const FISCAL_YEAR_FORMATS: Record<string, number> = { fy: 1, year: 4 };
const CURRENCY_DISPLAY_MODES: Record<string, number> = { symbol: 2, code: 6, symbolAndName: 10 };
const NUMERAL_SYSTEMS: Record<string, number> = { arabic: 1, devanagari: 5, bengali: 4, chineseFinancial: 1 };
const DIGIT_GROUPINGS: Record<string, number> = { grouping3: 2, none: 1, grouping2: 3 };
const DIGIT_GROUPING_SYMBOLS: Record<string, number> = { comma: 2, dot: 1, apostrophe: 4, space: 3 };
const DECIMAL_SEPARATORS: Record<string, number> = { dot: 1, comma: 2 };
const COORDINATE_DISPLAY_TYPES: Record<string, number> = { decimal: 1, dms: 5 };
const EXPENSE_AMOUNT_COLORS: Record<string, number> = { red: 2, green: 1, default: 0 };
const INCOME_AMOUNT_COLORS: Record<string, number> = { green: 1, red: 2, default: 0 };
const EDITABLE_RANGES: Record<string, number> = { all: 1, oneYear: 6, oneMonth: 5 };

function reverseLookup(record: Record<string, number>, fallback: string): (value: number) => string {
    const byValue = new Map<number, string>();

    for (const [key, value] of Object.entries(record)) {
        if (!byValue.has(value)) {
            byValue.set(value, key);
        }
    }

    return (value: number) => byValue.get(value) ?? fallback;
}

const reverseWeekDay = reverseLookup(WEEK_DAY_VALUES, INITIAL_PROFILE.firstDayOfWeek);
const reverseCalendarDisplayType = reverseLookup(CALENDAR_DISPLAY_TYPES, INITIAL_PROFILE.calendarDisplayType);
const reverseDateDisplayType = reverseLookup(DATE_DISPLAY_TYPES, INITIAL_PROFILE.dateDisplayType);
const reverseLongDateFormat = reverseLookup(LONG_DATE_FORMATS, INITIAL_PROFILE.longDateFormat);
const reverseShortDateFormat = reverseLookup(SHORT_DATE_FORMATS, INITIAL_PROFILE.shortDateFormat);
const reverseLongTimeFormat = reverseLookup(LONG_TIME_FORMATS, INITIAL_PROFILE.longTimeFormat);
const reverseShortTimeFormat = reverseLookup(SHORT_TIME_FORMATS, INITIAL_PROFILE.shortTimeFormat);
const reverseFiscalYearFormat = reverseLookup(FISCAL_YEAR_FORMATS, INITIAL_PROFILE.fiscalYearFormat);
const reverseCurrencyDisplayMode = reverseLookup(CURRENCY_DISPLAY_MODES, INITIAL_PROFILE.currencyDisplayMode);
const reverseNumeralSystem = reverseLookup(NUMERAL_SYSTEMS, INITIAL_PROFILE.numeralSystem);
const reverseDigitGrouping = reverseLookup(DIGIT_GROUPINGS, INITIAL_PROFILE.digitGrouping);
const reverseDigitGroupingSymbol = reverseLookup(DIGIT_GROUPING_SYMBOLS, INITIAL_PROFILE.digitGroupingSymbol);
const reverseDecimalSeparator = reverseLookup(DECIMAL_SEPARATORS, INITIAL_PROFILE.decimalSeparator);
const reverseCoordinateDisplayType = reverseLookup(COORDINATE_DISPLAY_TYPES, INITIAL_PROFILE.coordinateDisplayType);
const reverseExpenseAmountColor = reverseLookup(EXPENSE_AMOUNT_COLORS, INITIAL_PROFILE.expenseAmountColor);
const reverseIncomeAmountColor = reverseLookup(INCOME_AMOUNT_COLORS, INITIAL_PROFILE.incomeAmountColor);
const reverseEditableRange = reverseLookup(EDITABLE_RANGES, INITIAL_PROFILE.editableRange);

function profileToForm(profile: UserProfileResponse): ProfileForm {
    return {
        nickname: profile.nickname,
        email: profile.email,
        defaultAccount: profile.defaultAccountId || '0',
        useLastReconciledTime: profile.useLastReconciledTime ? 'enabled' : 'disabled',
        editableRange: reverseEditableRange(profile.transactionEditScope),
        language: profile.language || INITIAL_PROFILE.language,
        currency: profile.defaultCurrency || INITIAL_PROFILE.currency,
        firstDayOfWeek: reverseWeekDay(profile.firstDayOfWeek),
        fiscalYearStart: String(profile.fiscalYearStart || 1),
        calendarDisplayType: reverseCalendarDisplayType(profile.calendarDisplayType),
        dateDisplayType: reverseDateDisplayType(profile.dateDisplayType),
        longDateFormat: reverseLongDateFormat(profile.longDateFormat),
        shortDateFormat: reverseShortDateFormat(profile.shortDateFormat),
        longTimeFormat: reverseLongTimeFormat(profile.longTimeFormat),
        shortTimeFormat: reverseShortTimeFormat(profile.shortTimeFormat),
        fiscalYearFormat: reverseFiscalYearFormat(profile.fiscalYearFormat),
        currencyDisplayMode: reverseCurrencyDisplayMode(profile.currencyDisplayType),
        numeralSystem: reverseNumeralSystem(profile.numeralSystem),
        digitGrouping: reverseDigitGrouping(profile.digitGrouping),
        digitGroupingSymbol: reverseDigitGroupingSymbol(profile.digitGroupingSymbol),
        decimalSeparator: reverseDecimalSeparator(profile.decimalSeparator),
        coordinateDisplayType: reverseCoordinateDisplayType(profile.coordinateDisplayType),
        expenseAmountColor: reverseExpenseAmountColor(profile.expenseAmountColor),
        incomeAmountColor: reverseIncomeAmountColor(profile.incomeAmountColor),
        creditCardNotificationInterval: String(profile.creditCardNotificationInterval || INITIAL_PROFILE.creditCardNotificationInterval),
    };
}

function formToUpdateRequest(form: ProfileForm): UserProfileUpdateRequest {
    return {
        nickname: form.nickname,
        email: form.email,
        defaultAccountId: form.defaultAccount,
        useLastReconciledTime: form.useLastReconciledTime === 'enabled',
        transactionEditScope: EDITABLE_RANGES[form.editableRange] ?? EDITABLE_RANGES[INITIAL_PROFILE.editableRange],
        language: form.language,
        defaultCurrency: form.currency,
        firstDayOfWeek: WEEK_DAY_VALUES[form.firstDayOfWeek] ?? 0,
        fiscalYearStart: Number.parseInt(form.fiscalYearStart, 10) || 1,
        calendarDisplayType: CALENDAR_DISPLAY_TYPES[form.calendarDisplayType] ?? 1,
        dateDisplayType: DATE_DISPLAY_TYPES[form.dateDisplayType] ?? 1,
        longDateFormat: LONG_DATE_FORMATS[form.longDateFormat] ?? 1,
        shortDateFormat: SHORT_DATE_FORMATS[form.shortDateFormat] ?? 1,
        longTimeFormat: LONG_TIME_FORMATS[form.longTimeFormat] ?? 1,
        shortTimeFormat: SHORT_TIME_FORMATS[form.shortTimeFormat] ?? 1,
        fiscalYearFormat: FISCAL_YEAR_FORMATS[form.fiscalYearFormat] ?? 1,
        currencyDisplayType: CURRENCY_DISPLAY_MODES[form.currencyDisplayMode] ?? 2,
        numeralSystem: NUMERAL_SYSTEMS[form.numeralSystem] ?? 1,
        digitGrouping: DIGIT_GROUPINGS[form.digitGrouping] ?? 2,
        digitGroupingSymbol: DIGIT_GROUPING_SYMBOLS[form.digitGroupingSymbol] ?? 2,
        decimalSeparator: DECIMAL_SEPARATORS[form.decimalSeparator] ?? 1,
        coordinateDisplayType: COORDINATE_DISPLAY_TYPES[form.coordinateDisplayType] ?? 1,
        expenseAmountColor: EXPENSE_AMOUNT_COLORS[form.expenseAmountColor] ?? 0,
        incomeAmountColor: INCOME_AMOUNT_COLORS[form.incomeAmountColor] ?? 0,
        creditCardNotificationInterval:
            Number.parseInt(form.creditCardNotificationInterval, 10) ||
            Number.parseInt(INITIAL_PROFILE.creditCardNotificationInterval, 10),
    };
}

function resolveAvatarUrl(profile: UserProfileResponse): string | null {
    const avatar = profile.avatar;

    if (!avatar) {
        return null;
    }

    if (profile.avatarProvider === 'internal') {
        try {
            const avatarUrl = new URL(avatar);

            if (!avatarUrl.searchParams.has('token')) {
                return null;
            }
        } catch {
            return null;
        }
    }

    return resolveBackendAssetUrl(avatar);
}

export function UserBasicSettingPage() {
    const [profile, setProfile] = useState<ProfileForm>({ ...INITIAL_PROFILE });
    const [savedProfile, setSavedProfile] = useState<ProfileForm>({ ...INITIAL_PROFILE });
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [username, setUsername] = useState('');
    const [emailVerified, setEmailVerified] = useState(
        () => useAuthStore.getState().user?.emailVerified ?? false,
    );
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [avatar, setAvatar] = useState<string | null>(null);
    const avatarInputRef = useRef<HTMLInputElement>(null);
    const [savingAvatar, setSavingAvatar] = useState(false);

    function applyAvatarProfile(response: UserProfileResponse): void {
        setAvatar(resolveAvatarUrl(response));

        useAuthStore.getState().refreshProfile().catch(() => undefined);
    }

    useEffect(() => {
        let cancelled = false;

        (async () => {
            try {
                const [profileResponse, accountList] = await Promise.all([
                    getUserProfile(),
                    listAccounts({ visibleOnly: true }),
                ]);

                if (cancelled) {
                    return;
                }

                const form = profileToForm(profileResponse);

                setProfile(form);
                setSavedProfile(form);
                setAccounts(accountList);
                setUsername(profileResponse.username);
                setEmailVerified(profileResponse.emailVerified);
                setAvatar(resolveAvatarUrl(profileResponse));
                setLoadError('');
            } catch (error) {
                if (cancelled) {
                    return;
                }

                const user = useAuthStore.getState().user;

                if (user) {
                    setUsername(user.username);
                    setEmailVerified(user.emailVerified);
                    setAvatar(user.avatar ? resolveBackendAssetUrl(user.avatar) : null);
                }

                setLoadError(error instanceof ApiError ? error.errorMessage : 'Failed to load profile');
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    const changed = JSON.stringify(profile) !== JSON.stringify(savedProfile);

    function setField<K extends keyof ProfileForm>(field: K, value: ProfileForm[K]): void {
        setProfile((current) => ({ ...current, [field]: value }));
    }

    async function save(): Promise<void> {
        if (saving) {
            return;
        }

        setSaving(true);

        try {
            const response = await updateUserProfile(formToUpdateRequest(profile));

            if (response.newToken) {
                useAuthStore.setState({ token: response.newToken });
            }

            await useAuthStore.getState().refreshProfile();
            setSavedProfile({ ...profile });
            showSnackbarMessage('Your profile has been successfully updated');
        } catch (error) {
            showSnackbarMessage(error instanceof ApiError ? error.errorMessage : 'Failed to update profile');
        } finally {
            setSaving(false);
        }
    }

    function reset(): void {
        setProfile({ ...savedProfile });
    }

    async function updateAvatar(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file || savingAvatar) {
            return;
        }

        setSavingAvatar(true);
        try {
            const previousAvatar = avatar;
            const response = await updateAvatarRequest(file);

            if (previousAvatar) {
                deleteUserAvatarCacheEntry(previousAvatar).catch(() => undefined);
            }

            applyAvatarProfile(response);
            showSnackbarMessage('Your avatar has been successfully updated');
        } catch (error) {
            showSnackbarMessage(error instanceof ApiError ? error.errorMessage : 'Unable to update user avatar');
        } finally {
            setSavingAvatar(false);
        }
    }

    async function removeAvatar(): Promise<void> {
        if (savingAvatar || !avatar) {
            return;
        }
        if (!window.confirm('Are you sure you want to remove avatar?')) {
            return;
        }

        setSavingAvatar(true);
        try {
            const previousAvatar = avatar;
            const response = await removeAvatarRequest();

            if (previousAvatar) {
                deleteUserAvatarCacheEntry(previousAvatar).catch(() => undefined);
            }

            applyAvatarProfile(response);
            showSnackbarMessage('Your avatar has been successfully removed');
        } catch (error) {
            showSnackbarMessage(error instanceof ApiError ? error.errorMessage : 'Unable to remove user avatar');
        } finally {
            setSavingAvatar(false);
        }
    }

    return (
        <SettingCard title="Basic Settings">
            {loadError && (
                <div className="folio-panel__body">
                    <span className="text-body-medium text-medium-emphasis">Failed to load profile: {loadError}</span>
                </div>
            )}

            <div className="user-profile-header">
                <Menu
                    portal
                    align="end"
                    trigger={({ toggle }) => (
                        <button type="button" className="user-profile-avatar-icon" aria-label="Avatar" onClick={toggle}>
                            {avatar ? (
                                <img src={avatar} alt="" className="user-profile-avatar" />
                            ) : (
                                <span className="user-profile-avatar user-profile-avatar--placeholder">
                                    <MdiIcon path={mdiAccount} size={44} />
                                </span>
                            )}
                            <span className="user-profile-avatar__edit">
                                <MdiIcon path={mdiAccountEditOutline} size={24} />
                            </span>
                        </button>
                    )}
                >
                    {(close) => (
                        <>
                            <button
                                type="button"
                                className="folio-menu__item"
                                onClick={() => {
                                    close();
                                    avatarInputRef.current?.click();
                                }}
                            >
                                Update Avatar
                            </button>
                            <button
                                type="button"
                                className="folio-menu__item"
                                disabled={!avatar}
                                onClick={() => {
                                    close();
                                    void removeAvatar();
                                }}
                            >
                                Remove Avatar
                            </button>
                        </>
                    )}
                </Menu>

                <div className="flex min-w-0 flex-col justify-center gap-2">
                    <div className="flex items-baseline gap-1 text-body-large">
                        <span className="text-medium-emphasis">Username:</span>
                        <span>{username || '—'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-body-large">
                        <MdiIcon
                            path={emailVerified ? mdiCheckCircleOutline : mdiCloseCircleOutline}
                            size={18}
                            className={emailVerified ? 'text-income' : 'text-expense'}
                        />
                        <span>{emailVerified ? 'Email address is verified' : 'Email address is not verified'}</span>
                    </div>
                </div>
            </div>

            <hr className="folio-divider" />

            <div className="setting-item-group">
                <SettingRow label="Nickname" controlWidth="24rem">
                    <input
                        type="text"
                        className="folio-input"
                        autoComplete="nickname"
                        placeholder="Your nickname"
                        disabled={loading}
                        value={profile.nickname}
                        onChange={(event) => setField('nickname', event.target.value)}
                    />
                </SettingRow>
                <SettingRow label="E-mail" controlWidth="24rem">
                    <input
                        type="email"
                        className="folio-input"
                        autoComplete="email"
                        placeholder="Your email address"
                        disabled={loading}
                        value={profile.email}
                        onChange={(event) => setField('email', event.target.value)}
                    />
                </SettingRow>
                <SettingRow label="Default Account" controlWidth="24rem">
                    <AccountSelect
                        accounts={accounts}
                        value={profile.defaultAccount}
                        onChange={(value) => setField('defaultAccount', value || '0')}
                        label="Default Account"
                        disabled={loading}
                        allowNone
                        noneLabel="None"
                    />
                </SettingRow>
                <SettingRow label="Use Last Reconciled Time" controlWidth="24rem">
                    <SettingSelect
                        value={profile.useLastReconciledTime}
                        options={OPTIONS.enableDisable}
                        disabled={loading}
                        onChange={(value) => setField('useLastReconciledTime', value)}
                    />
                </SettingRow>
                <SettingRow label="Editable Transaction Range" controlWidth="24rem">
                    <SettingSelect
                        value={profile.editableRange}
                        options={OPTIONS.editableRange}
                        disabled={loading}
                        onChange={(value) => setField('editableRange', value)}
                    />
                </SettingRow>
            </div>

            <hr className="folio-divider" />

            <div className="setting-item-group">
                <SettingRow label="Language" controlWidth="24rem">
                    <SettingSelect
                        value={profile.language}
                        options={OPTIONS.languages}
                        disabled={loading}
                        onChange={(value) => setField('language', value)}
                    />
                </SettingRow>
                <SettingRow label="Default Currency" controlWidth="24rem">
                    <SettingSelect
                        value={profile.currency}
                        options={OPTIONS.currencies}
                        disabled={loading}
                        onChange={(value) => setField('currency', value)}
                    />
                </SettingRow>
                <SettingRow label="First Day of Week" controlWidth="24rem">
                    <SettingSelect
                        value={profile.firstDayOfWeek}
                        options={OPTIONS.weekDays}
                        disabled={loading}
                        onChange={(value) => setField('firstDayOfWeek', value)}
                    />
                </SettingRow>
                <SettingRow label="Fiscal Year Start Date" controlWidth="24rem">
                    <SettingSelect
                        value={profile.fiscalYearStart}
                        options={OPTIONS.fiscalYearStart}
                        disabled={loading}
                        onChange={(value) => setField('fiscalYearStart', value)}
                    />
                </SettingRow>
            </div>

            <hr className="folio-divider" />

            <div className="setting-item-group">
                <SettingRow label="Calendar Display Type" controlWidth="24rem">
                    <SettingSelect
                        value={profile.calendarDisplayType}
                        options={OPTIONS.calendarDisplayTypes}
                        disabled={loading}
                        onChange={(value) => setField('calendarDisplayType', value)}
                    />
                </SettingRow>
                <SettingRow label="Date Display Type" controlWidth="24rem">
                    <SettingSelect
                        value={profile.dateDisplayType}
                        options={OPTIONS.dateDisplayTypes}
                        disabled={loading}
                        onChange={(value) => setField('dateDisplayType', value)}
                    />
                </SettingRow>
                <SettingRow label="Long Date Format" controlWidth="24rem">
                    <SettingSelect
                        value={profile.longDateFormat}
                        options={OPTIONS.longDateFormats}
                        disabled={loading}
                        onChange={(value) => setField('longDateFormat', value)}
                    />
                </SettingRow>
                <SettingRow label="Short Date Format" controlWidth="24rem">
                    <SettingSelect
                        value={profile.shortDateFormat}
                        options={OPTIONS.shortDateFormats}
                        disabled={loading}
                        onChange={(value) => setField('shortDateFormat', value)}
                    />
                </SettingRow>
                <SettingRow label="Long Time Format" controlWidth="24rem">
                    <SettingSelect
                        value={profile.longTimeFormat}
                        options={OPTIONS.longTimeFormats}
                        disabled={loading}
                        onChange={(value) => setField('longTimeFormat', value)}
                    />
                </SettingRow>
                <SettingRow label="Short Time Format" controlWidth="24rem">
                    <SettingSelect
                        value={profile.shortTimeFormat}
                        options={OPTIONS.shortTimeFormats}
                        disabled={loading}
                        onChange={(value) => setField('shortTimeFormat', value)}
                    />
                </SettingRow>
                <SettingRow label="Fiscal Year Format" controlWidth="24rem">
                    <SettingSelect
                        value={profile.fiscalYearFormat}
                        options={OPTIONS.fiscalYearFormats}
                        disabled={loading}
                        onChange={(value) => setField('fiscalYearFormat', value)}
                    />
                </SettingRow>
            </div>

            <hr className="folio-divider" />

            <div className="setting-item-group">
                <SettingRow label="Currency Display Mode" controlWidth="24rem">
                    <SettingSelect
                        value={profile.currencyDisplayMode}
                        options={OPTIONS.currencyDisplayModes}
                        disabled={loading}
                        onChange={(value) => setField('currencyDisplayMode', value)}
                    />
                </SettingRow>
                <SettingRow label="Numeral System" controlWidth="24rem">
                    <SettingSelect
                        value={profile.numeralSystem}
                        options={OPTIONS.numeralSystems}
                        disabled={loading}
                        onChange={(value) => setField('numeralSystem', value)}
                    />
                </SettingRow>
                <SettingRow label="Digit Grouping" controlWidth="24rem">
                    <SettingSelect
                        value={profile.digitGrouping}
                        options={OPTIONS.digitGroupings}
                        disabled={loading}
                        onChange={(value) => setField('digitGrouping', value)}
                    />
                </SettingRow>
                <SettingRow label="Digit Grouping Symbol" controlWidth="24rem">
                    <SettingSelect
                        value={profile.digitGroupingSymbol}
                        options={OPTIONS.digitGroupingSymbols}
                        disabled={loading}
                        onChange={(value) => setField('digitGroupingSymbol', value)}
                    />
                </SettingRow>
                <SettingRow label="Decimal Separator" controlWidth="24rem">
                    <SettingSelect
                        value={profile.decimalSeparator}
                        options={OPTIONS.decimalSeparators}
                        disabled={loading}
                        onChange={(value) => setField('decimalSeparator', value)}
                    />
                </SettingRow>
            </div>

            <hr className="folio-divider" />

            <div className="setting-item-group">
                <SettingRow label="Geographic Location Format" controlWidth="24rem">
                    <SettingSelect
                        value={profile.coordinateDisplayType}
                        options={OPTIONS.coordinateDisplayTypes}
                        disabled={loading}
                        onChange={(value) => setField('coordinateDisplayType', value)}
                    />
                </SettingRow>
            </div>

            <hr className="folio-divider" />

            <div className="setting-item-group">
                <SettingRow label="Expense Amount Color" controlWidth="24rem">
                    <SettingSelect
                        value={profile.expenseAmountColor}
                        options={OPTIONS.expenseAmountColors}
                        disabled={loading}
                        onChange={(value) => setField('expenseAmountColor', value)}
                    />
                </SettingRow>
                <SettingRow label="Income Amount Color" controlWidth="24rem">
                    <SettingSelect
                        value={profile.incomeAmountColor}
                        options={OPTIONS.incomeAmountColors}
                        disabled={loading}
                        onChange={(value) => setField('incomeAmountColor', value)}
                    />
                </SettingRow>
            </div>

            <hr className="folio-divider" />

            <div className="setting-item-group">
                <SettingRow label="Credit Card Notification Check Interval" controlWidth="24rem">
                    <SettingSelect
                        value={profile.creditCardNotificationInterval}
                        options={OPTIONS.creditCardNotificationIntervals}
                        disabled={loading}
                        onChange={(value) => setField('creditCardNotificationInterval', value)}
                    />
                </SettingRow>
            </div>

            <div className="setting-item__footer">
                <button type="button" className="folio-btn folio-btn--primary" disabled={!changed || loading || saving} onClick={save}>
                    Save Changes
                </button>
                <button type="button" className="folio-btn folio-btn--tonal" onClick={reset}>
                    Reset
                </button>
            </div>

            <input ref={avatarInputRef} type="file" accept={SUPPORTED_IMAGE_EXTENSIONS} className="hidden" onChange={(event) => void updateAvatar(event)} />
        </SettingCard>
    );
}
