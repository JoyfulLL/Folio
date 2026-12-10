import { createClientSessionId } from '@/shared/lib/id';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { cn } from '@/shared/lib/utils';
import { addAccount, getAccount, modifyAccount, type AccountCreateRequest, type AccountModifyRequest } from '@/api/accounts';
import type { AccountInfoResponse } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { centsToNumber, centsToString, majorToCents } from '@/shared/lib/money';
import { getColorsInRows } from '@/lib/color';
import { ACCOUNT_CATEGORIES } from './account-categories';
import { ALL_ACCOUNT_ICONS, DEFAULT_ACCOUNT_ICON_ID } from '@/consts/icon';
import { ItemIcon } from '@/components/base/item-icon';
import { IconType } from '@/core/icon';
import { ALL_ACCOUNT_COLORS, DEFAULT_ACCOUNT_COLOR } from '@/consts/color';
import { ALL_CURRENCIES } from '@/consts/currency';
import { mdiCheck, mdiChevronDown, mdiClose, mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { MobileNavbarPortal } from '@/features/mobile/mobile-navbar-portal';
import '@/styles/legacy/data-pages.scss';

const SINGLE_ACCOUNT = 1;
const MULTI_SUB_ACCOUNTS = 2;
const CREDIT_CARD_CATEGORY = 3;
const DEFAULT_CURRENCIES = ['CNY', 'USD', 'EUR', 'JPY', 'GBP', 'HKD', 'TWD', 'AUD', 'CAD', 'SGD'];
const DEFAULT_NOTIFICATION_MINUTES = 9 * 60;
const NOTIFICATION_TIME_STEP_MINUTES = 5;

const CATEGORY_DEFAULT_ICONS: Record<number, string> = {
    1: '1',
    2: '110',
    3: '100',
    4: '500',
    5: '600',
    6: '700',
    7: '800',
    8: '30',
    9: '110',
};

interface AccountForm {
    id?: string;
    name: string;
    category: number;
    type: number;
    icon: string;
    iconType: number;
    color: string;
    currency: string;
    balance: string;
    balanceTime: number;
    comment: string;
    hidden: boolean;
    creditCardLimit: string;
    creditCardStatementDate: string;
    creditCardBankName: string;
    creditCardCardName: string;
    creditCardLastFourDigits: string;
    creditCardExpireMonth: string;
    creditCardExpireYear: string;
    creditCardCardholderName: string;
    creditCardStatementDateIncludeTransaction: boolean;
    creditCardRepaymentDateType: number;
    creditCardRepaymentDaysAfterStatement: string;
    creditCardRepaymentDayOfMonth: string;
    creditCardStatementReminderEnabled: boolean;
    creditCardStatementEmailEnabled: boolean;
    creditCardRepaymentReminderEnabled: boolean;
    creditCardRepaymentReminderDaysBefore: string;
    creditCardNotificationMinutesOfDay: number;
    creditCardIsEntityCard: boolean;
    creditCardCurrencyLimit: string;
    subAccounts: AccountForm[];
}

function isLiabilityCategory(category: number): boolean {
    return ACCOUNT_CATEGORIES.find((item) => item.backendCategory === category)?.isLiability ?? false;
}

function displayBalance(cents: string, liability: boolean): string {
    const value = centsToNumber(cents);
    return (liability ? Math.abs(value) : value).toFixed(2);
}

function balanceToCents(value: string, liability: boolean): string {
    const cents = majorToCents(value);
    return String(liability ? -cents : cents);
}

function optionalNumber(value: string): number | undefined {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function newForm(category: number, defaultCurrency: string): AccountForm {
    return {
        name: '',
        category,
        type: SINGLE_ACCOUNT,
        icon: CATEGORY_DEFAULT_ICONS[category] ?? DEFAULT_ACCOUNT_ICON_ID,
        iconType: 0,
        color: DEFAULT_ACCOUNT_COLOR,
        currency: defaultCurrency,
        balance: '0.00',
        balanceTime: Math.floor(Date.now() / 1000),
        comment: '',
        hidden: false,
        creditCardLimit: '0.00',
        creditCardStatementDate: '0',
        creditCardBankName: '',
        creditCardCardName: '',
        creditCardLastFourDigits: '',
        creditCardExpireMonth: '0',
        creditCardExpireYear: '0',
        creditCardCardholderName: '',
        creditCardStatementDateIncludeTransaction: false,
        creditCardRepaymentDateType: 0,
        creditCardRepaymentDaysAfterStatement: '0',
        creditCardRepaymentDayOfMonth: '0',
        creditCardStatementReminderEnabled: false,
        creditCardStatementEmailEnabled: false,
        creditCardRepaymentReminderEnabled: false,
        creditCardRepaymentReminderDaysBefore: '0',
        creditCardNotificationMinutesOfDay: DEFAULT_NOTIFICATION_MINUTES,
        creditCardIsEntityCard: true,
        creditCardCurrencyLimit: '',
        subAccounts: [],
    };
}

function fromAccount(account: AccountInfoResponse): AccountForm {
    const liability = isLiabilityCategory(account.category);
    return {
        id: account.id,
        name: account.name,
        category: account.category,
        type: account.type,
        icon: account.icon,
        // Preserve a user-custom icon assignment when editing, so an existing
        // custom icon survives a round-trip through this dialog.
        iconType: account.iconType ?? 0,
        color: account.color,
        currency: account.currency,
        balance: displayBalance(account.balance, liability),
        balanceTime: Math.floor(Date.now() / 1000),
        comment: account.comment ?? '',
        hidden: !!account.hidden,
        creditCardLimit: account.creditCardLimit ? centsToString(account.creditCardLimit) : '0.00',
        creditCardStatementDate: String(account.creditCardStatementDate ?? 0),
        creditCardBankName: account.creditCardBankName ?? '',
        creditCardCardName: account.creditCardCardName ?? '',
        creditCardLastFourDigits: account.creditCardLastFourDigits ?? '',
        creditCardExpireMonth: String(account.creditCardExpireMonth ?? 0),
        creditCardExpireYear: String(account.creditCardExpireYear ?? 0),
        creditCardCardholderName: account.creditCardCardholderName ?? '',
        creditCardStatementDateIncludeTransaction: !!account.creditCardStatementDateIncludeTransaction,
        creditCardRepaymentDateType: account.creditCardRepaymentDateType ?? 0,
        creditCardRepaymentDaysAfterStatement: String(account.creditCardRepaymentDaysAfterStatement ?? 0),
        creditCardRepaymentDayOfMonth: String(account.creditCardRepaymentDayOfMonth ?? 0),
        creditCardStatementReminderEnabled: !!account.creditCardStatementReminderEnabled,
        creditCardStatementEmailEnabled: !!account.creditCardStatementEmailEnabled,
        creditCardRepaymentReminderEnabled: !!account.creditCardRepaymentReminderEnabled,
        creditCardRepaymentReminderDaysBefore: String(account.creditCardRepaymentReminderDaysBefore ?? 0),
        creditCardNotificationMinutesOfDay:
            typeof account.creditCardNotificationMinutesOfDay === 'number'
                ? account.creditCardNotificationMinutesOfDay
                : DEFAULT_NOTIFICATION_MINUTES,
        creditCardIsEntityCard: account.creditCardIsEntityCard !== false,
        creditCardCurrencyLimit: account.creditCardCurrencyLimit ?? '',
        subAccounts: (account.subAccounts ?? []).map((sub) => fromAccount(sub)),
    };
}

function sessionId(): string {
    return createClientSessionId();
}

function currencyName(code: string): string {
    try {
        return new Intl.DisplayNames(['en'], { type: 'currency' }).of(code) ?? code;
    } catch {
        return code;
    }
}

function currencySymbol(code: string): string {
    return ALL_CURRENCIES[code]?.symbol?.normal ?? code;
}

function formatMinuteOfDay(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

interface SelectOption<T extends string | number> {
    value: T;
    label: string;
    icon?: ReactNode;
    trailing?: ReactNode;
}

interface MenuFieldProps<T extends string | number> {
    label: string;
    value: T;
    options: Array<SelectOption<T>>;
    onChange: (value: T) => void;
    full?: boolean;
    disabled?: boolean;
    valueContent?: ReactNode;
}

function MenuField<T extends string | number>({
    label,
    value,
    options,
    onChange,
    full,
    disabled,
    valueContent,
}: MenuFieldProps<T>) {
    const selected = options.find((option) => option.value === value);

    return (
        <fieldset className={cn('account-field', full && 'account-field--full')}>
            <legend>{label}</legend>
            <Menu
                portal
                panelClassName="account-menu-panel"
                trigger={({ open, toggle }) => (
                    <button
                        type="button"
                        className="account-field__control account-field__control--button"
                        aria-expanded={open}
                        disabled={disabled}
                        onClick={toggle}
                    >
                        <span className="account-field__value">
                            {valueContent ?? (
                                <>
                                    {selected?.icon}
                                    <span className="min-w-0 flex-1 truncate">{selected?.label ?? String(value)}</span>
                                    {selected?.trailing}
                                </>
                            )}
                        </span>
                        <MdiIcon path={mdiChevronDown} size={18} />
                    </button>
                )}
            >
                {(close) =>
                    options.map((option) => (
                        <button
                            key={String(option.value)}
                            type="button"
                            role="menuitemradio"
                            aria-checked={option.value === value}
                            className={cn('folio-menu__item', option.value === value && 'folio-menu__item--active')}
                            onClick={() => {
                                onChange(option.value);
                                close();
                            }}
                        >
                            <span className="flex w-4 shrink-0 items-center justify-center">
                                {option.value === value && <MdiIcon path={mdiCheck} size={16} />}
                            </span>
                            {option.icon}
                            <span className="min-w-0 flex-1 truncate text-start">{option.label}</span>
                            {option.trailing}
                        </button>
                    ))
                }
            </Menu>
        </fieldset>
    );
}

function ColorDropdown({ value, onPick }: { value: string; onPick: (value: string) => void }) {
    const initialColor = ALL_ACCOUNT_COLORS.some((color) => color === value) ? 'system' : 'custom';
    const [tab, setTab] = useState<'system' | 'custom'>(initialColor);
    const [hexText, setHexText] = useState(`#${/^[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : '000000'}`);
    const rows = useMemo(() => getColorsInRows(ALL_ACCOUNT_COLORS, 7), []);

    useEffect(() => {
        setHexText(`#${/^[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : '000000'}`);
    }, [value]);

    function applyHex(next: string): void {
        setHexText(next);
        const hex = next.replace(/^#/, '').toLowerCase();

        if (/^[0-9a-f]{6}$/.test(hex)) {
            onPick(hex);
        }
    }

    return (
        <div className="color-select-dropdown">
            <div className="color-select-tabs">
                <button
                    type="button"
                    className={cn('color-select-tab', tab === 'system' && 'color-select-tab--active')}
                    onClick={() => setTab('system')}
                >
                    System Colors
                </button>
                <button
                    type="button"
                    className={cn('color-select-tab', tab === 'custom' && 'color-select-tab--active')}
                    onClick={() => setTab('custom')}
                >
                    Custom Color
                </button>
            </div>

            {tab === 'system' ? (
                <div className="color-select-grid">
                    {rows.map((row, rowIndex) => (
                        <div
                            key={rowIndex}
                            className={cn('color-select-row', row.some((item) => item.color === value) && 'color-select-row--selected')}
                        >
                            {row.map(({ color }) => (
                                <button
                                    key={color}
                                    type="button"
                                    className="color-select-swatch"
                                    aria-label={`#${color}`}
                                    onClick={() => onPick(color)}
                                >
                                    <span className="account-color-swatch" style={{ backgroundColor: `#${color}` }} />
                                    {color === value && <MdiIcon path={mdiCheck} size={14} className="color-select-check" />}
                                </button>
                            ))}
                        </div>
                    ))}
                </div>
            ) : (
                <div className="color-select-custom">
                    <input
                        type="color"
                        aria-label="Custom Color"
                        value={/^[0-9a-f]{6}$/i.test(hexText) ? hexText : '#000000'}
                        onChange={(event) => applyHex(event.target.value)}
                    />
                    <input
                        type="text"
                        aria-label="Color code"
                        value={hexText}
                        onChange={(event) => applyHex(event.target.value)}
                    />
                </div>
            )}
        </div>
    );
}

function ColorField({
    label,
    value,
    onChange,
    disabled,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
}) {
    return (
        <fieldset className="account-field">
            <legend>{label}</legend>
            <Menu
                portal
                panelClassName="account-menu-panel account-color-menu-panel"
                trigger={({ open, toggle }) => (
                    <button
                        type="button"
                        className="account-field__control account-field__control--button"
                        aria-expanded={open}
                        disabled={disabled}
                        onClick={toggle}
                    >
                        <span className="account-field__value">
                            <span className="account-color-swatch" style={{ backgroundColor: `#${/^[0-9a-f]{6}$/i.test(value) ? value : '000000'}` }} />
                        </span>
                        <MdiIcon path={mdiChevronDown} size={18} />
                    </button>
                )}
            >
                {(close) => (
                    <ColorDropdown
                        value={value}
                        onPick={(next) => {
                            onChange(next);
                            close();
                        }}
                    />
                )}
            </Menu>
        </fieldset>
    );
}

function SwitchField({
    label,
    hint,
    checked,
    onChange,
    disabled,
}: {
    label: string;
    hint?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
}) {
    return (
        <div className="account-switch-field">
            <button
                type="button"
                className="account-switch-field__row"
                role="switch"
                aria-checked={checked}
                disabled={disabled}
                onClick={() => onChange(!checked)}
            >
                <span className={cn('folio-switch', checked && 'folio-switch--on')}>
                    <span className="folio-switch__thumb" />
                </span>
                <span>{label}</span>
            </button>
            {hint && <p className="account-switch-field__hint">{hint}</p>}
        </div>
    );
}

interface AccountDialogProps {
    initialCategory: number;
    editingAccount: AccountInfoResponse | null;
    onClose: () => void;
    onSaved: (account: AccountInfoResponse) => void;
    /** Render the form as a full mobile page instead of a modal dialog. */
    pageMode?: boolean;
}

export function AccountDialog({ initialCategory, editingAccount, onClose, onSaved, pageMode = false }: AccountDialogProps) {
    const defaultCurrency = useAuthStore((state) => state.user?.defaultCurrency || 'CNY');
    const [form, setForm] = useState<AccountForm>(() => newForm(initialCategory, defaultCurrency));
    const [loading, setLoading] = useState(!!editingAccount);
    const [submitting, setSubmitting] = useState(false);
    const [selectedSubAccountIndex, setSelectedSubAccountIndex] = useState(-1);
    const [showAdvancedCardDetails, setShowAdvancedCardDetails] = useState(false);

    useEffect(() => {
        let cancelled = false;

        if (!editingAccount) {
            setForm(newForm(initialCategory, defaultCurrency));
            setSelectedSubAccountIndex(-1);
            setShowAdvancedCardDetails(false);
            setLoading(false);
            return () => {
                cancelled = true;
            };
        }

        setLoading(true);
        getAccount(editingAccount.id)
            .then((account) => {
                if (!cancelled) {
                    setForm(fromAccount(account));
                }
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load account');
                    setForm(fromAccount(editingAccount));
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [editingAccount, initialCategory, defaultCurrency]);

    const activeIsMain = selectedSubAccountIndex < 0 || form.type !== MULTI_SUB_ACCOUNTS;
    const activeAccount = activeIsMain
        ? form
        : form.subAccounts[selectedSubAccountIndex] ?? form;
    const isCreditCard = form.category === CREDIT_CARD_CATEGORY;

    function updateMain<K extends keyof AccountForm>(key: K, value: AccountForm[K]): void {
        setForm((current) => ({ ...current, [key]: value }));
    }

    function updateActive<K extends keyof AccountForm>(key: K, value: AccountForm[K]): void {
        setForm((current) => {
            if (activeIsMain) {
                return { ...current, [key]: value };
            }
            return {
                ...current,
                subAccounts: current.subAccounts.map((sub, index) =>
                    index === selectedSubAccountIndex ? { ...sub, [key]: value } : sub,
                ),
            };
        });
    }

    function changeCategory(category: number): void {
        setForm((current) => ({
            ...current,
            category,
            icon: CATEGORY_DEFAULT_ICONS[category] ?? current.icon,
            iconType: 0,
            subAccounts: current.subAccounts.map((sub) => ({
                ...sub,
                category,
                icon: CATEGORY_DEFAULT_ICONS[category] ?? sub.icon,
                iconType: 0,
            })),
        }));
    }

    function changeType(type: number): void {
        setForm((current) => ({
            ...current,
            type,
            subAccounts:
                type === MULTI_SUB_ACCOUNTS && current.subAccounts.length === 0
                    ? [{ ...newForm(current.category, current.currency), balance: '0.00' }]
                    : current.subAccounts,
        }));
        setSelectedSubAccountIndex(-1);
    }

    function addSubAccount(): void {
        setForm((current) => ({
            ...current,
            subAccounts: [...current.subAccounts, { ...newForm(current.category, current.currency), balance: '0.00' }],
        }));
        setSelectedSubAccountIndex(form.subAccounts.length);
    }

    function removeSubAccount(index: number): void {
        setForm((current) => ({ ...current, subAccounts: current.subAccounts.filter((_, i) => i !== index) }));
        setSelectedSubAccountIndex((current) => {
            if (current === index) {
                return -1;
            }
            return current > index ? current - 1 : current;
        });
    }

    const categoryOptions = useMemo<Array<SelectOption<number>>>(
        () =>
            ACCOUNT_CATEGORIES.map((category) => ({
                value: category.backendCategory,
                label: category.name,
                icon: <MdiIcon path={category.icon} size={22} />,
            })),
        [],
    );

    const iconOptions = useMemo<Array<SelectOption<string>>>(() => {
        const options = Object.entries(ALL_ACCOUNT_ICONS).map(([id]) => ({
            value: id,
            label: `Icon ${id}`,
            icon: (
                <ItemIconPreview
                    iconId={id}
                    color={activeAccount.color}
                />
            ),
        }));

        if (activeAccount.iconType === 1 && !(activeAccount.icon in ALL_ACCOUNT_ICONS)) {
            options.unshift({
                value: activeAccount.icon,
                label: 'Custom Icon',
                icon: <ItemIconPreview iconId={activeAccount.icon} color={activeAccount.color} />,
            });
        }

        return options;
    }, [activeAccount.color, activeAccount.icon, activeAccount.iconType]);

    const currencies = Array.from(new Set([defaultCurrency, ...DEFAULT_CURRENCIES, form.currency, activeAccount.currency])).filter(Boolean);
    const currencyOptions = useMemo<Array<SelectOption<string>>>(
        () =>
            currencies.map((code) => ({
                value: code,
                label: currencyName(code),
                trailing: <span className="account-menu-code">{code}</span>,
            })),
        [currencies.join(',')],
    );

    const monthDayOptions = useMemo<Array<SelectOption<string>>>(
        () => [
            { value: '0', label: 'Not set' },
            ...Array.from({ length: 28 }, (_, index) => ({
                value: String(index + 1),
                label: String(index + 1),
            })),
        ],
        [],
    );

    const percentDayOptions = useMemo<Array<SelectOption<string>>>(
        () => [
            { value: '0', label: 'Not set' },
            ...Array.from({ length: 99 }, (_, index) => ({
                value: String(index + 1),
                label: String(index + 1),
            })),
        ],
        [],
    );

    const repaymentDateTypeOptions: Array<SelectOption<number>> = [
        { value: 0, label: 'Not set' },
        { value: 1, label: 'Days After Statement Date' },
        { value: 2, label: 'Fixed Day Each Month' },
    ];

    const expireMonthOptions = useMemo<Array<SelectOption<string>>>(
        () => [
            { value: '0', label: 'Not set' },
            ...Array.from({ length: 12 }, (_, index) => ({
                value: String(index + 1),
                label: new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(2020, index, 1)),
            })),
        ],
        [],
    );

    const expireYearOptions = useMemo<Array<SelectOption<string>>>(
        () => {
            const currentYear = new Date().getFullYear();
            return [
                { value: '0', label: 'Not set' },
                ...Array.from({ length: 31 }, (_, index) => ({
                    value: String(currentYear - 10 + index),
                    label: String(currentYear - 10 + index),
                })),
            ];
        },
        [],
    );

    const notificationTimeOptions = useMemo<Array<SelectOption<string>>>(
        () =>
            Array.from({ length: Math.floor(1440 / NOTIFICATION_TIME_STEP_MINUTES) }, (_, index) => {
                const minutes = index * NOTIFICATION_TIME_STEP_MINUTES;
                return { value: String(minutes), label: formatMinuteOfDay(minutes) };
            }),
        [],
    );

    const notificationsEnabled =
        activeAccount.creditCardStatementReminderEnabled ||
        activeAccount.creditCardStatementEmailEnabled ||
        activeAccount.creditCardRepaymentReminderEnabled;

    function creditCardFields(account: AccountForm, includeMainOnlyFields: boolean): Partial<AccountCreateRequest> {
        if (!isCreditCard) {
            return {};
        }

        const limit = majorToCents(account.creditCardLimit);
        const fields: Partial<AccountCreateRequest> = {
            creditCardStatementDate: Number.parseInt(account.creditCardStatementDate, 10) || 0,
            creditCardBankName: account.creditCardBankName.trim() || undefined,
            creditCardCardName: account.creditCardCardName.trim() || undefined,
            creditCardLastFourDigits: account.creditCardLastFourDigits.trim() || undefined,
            creditCardExpireMonth: optionalNumber(account.creditCardExpireMonth),
            creditCardExpireYear: optionalNumber(account.creditCardExpireYear),
            creditCardCardholderName: account.creditCardCardholderName.trim() || undefined,
            creditCardStatementDateIncludeTransaction: account.creditCardStatementDateIncludeTransaction,
            creditCardRepaymentDateType: account.creditCardRepaymentDateType,
            creditCardRepaymentDaysAfterStatement: optionalNumber(account.creditCardRepaymentDaysAfterStatement),
            creditCardRepaymentDayOfMonth: optionalNumber(account.creditCardRepaymentDayOfMonth),
            creditCardStatementReminderEnabled: account.creditCardStatementReminderEnabled,
            creditCardStatementEmailEnabled: account.creditCardStatementEmailEnabled,
            creditCardRepaymentReminderEnabled: account.creditCardRepaymentReminderEnabled,
            creditCardRepaymentReminderDaysBefore: optionalNumber(account.creditCardRepaymentReminderDaysBefore),
            creditCardCurrencyLimit: account.creditCardCurrencyLimit.trim() || undefined,
        };

        if (includeMainOnlyFields) {
            fields.creditCardLimit = limit > 0 ? String(limit) : undefined;
            fields.creditCardIsEntityCard = account.creditCardIsEntityCard;
        }

        if (
            account.creditCardStatementReminderEnabled ||
            account.creditCardStatementEmailEnabled ||
            account.creditCardRepaymentReminderEnabled
        ) {
            fields.creditCardNotificationMinutesOfDay = account.creditCardNotificationMinutesOfDay;
            fields.creditCardNotificationTimezoneName = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
            fields.creditCardNotificationTimezoneUtcOffset = -new Date().getTimezoneOffset();
        }

        return fields;
    }

    function submit(): void {
        const liability = isLiabilityCategory(form.category);
        const common = {
            name: form.name.trim(),
            category: form.category,
            icon: form.icon,
            iconType: form.iconType,
            color: form.color,
            currency: form.currency,
            comment: form.comment.trim(),
        };

        setSubmitting(true);

        const promise = editingAccount
            ? modifyAccount({
                  ...common,
                  ...creditCardFields(form, true),
                  id: editingAccount.id,
                  type: form.type,
                  lastReconciledTime: editingAccount.lastReconciledTime,
                  hidden: form.hidden,
                  clientSessionId: sessionId(),
                  subAccounts: form.subAccounts.map((sub) => ({
                      ...common,
                      ...creditCardFields(sub, false),
                      id: sub.id ?? '0',
                      name: sub.name.trim(),
                      category: form.category,
                      type: SINGLE_ACCOUNT,
                      icon: sub.icon,
                      iconType: sub.iconType,
                      color: sub.color,
                      currency: sub.currency,
                      ...(!sub.id || sub.id === '0'
                          ? {
                                balance: balanceToCents(sub.balance, liability),
                                balanceTime: sub.balanceTime,
                            }
                          : {}),
                      comment: sub.comment.trim(),
                      hidden: sub.hidden,
                  })),
              } as AccountModifyRequest)
            : addAccount({
                  ...common,
                  ...creditCardFields(form, true),
                  type: form.type,
                  balance: form.type === SINGLE_ACCOUNT ? balanceToCents(form.balance, liability) : '0',
                  balanceTime: form.type === SINGLE_ACCOUNT ? form.balanceTime : 0,
                  clientSessionId: sessionId(),
                  subAccounts:
                      form.type === MULTI_SUB_ACCOUNTS
                          ? form.subAccounts.map((sub) => ({
                                ...common,
                                ...creditCardFields(sub, false),
                                name: sub.name.trim(),
                                category: form.category,
                                type: SINGLE_ACCOUNT,
                                icon: sub.icon,
                                iconType: sub.iconType,
                                color: sub.color,
                                currency: sub.currency,
                                balance: balanceToCents(sub.balance, liability),
                                balanceTime: sub.balanceTime,
                                comment: sub.comment.trim(),
                            }))
                          : undefined,
              } as AccountCreateRequest);

        promise
            .then((saved) => {
                showSnackbarMessage(editingAccount ? 'Account has been updated' : 'Account has been added');
                onSaved(saved);
            })
            .catch((error: unknown) => {
                showSnackbarMessage(error instanceof Error ? error.message : 'Failed to save account');
            })
            .finally(() => setSubmitting(false));
    }

    const invalid =
        !form.name.trim() ||
        submitting ||
        loading ||
        (form.type === MULTI_SUB_ACCOUNTS &&
            (form.subAccounts.length === 0 || form.subAccounts.some((sub) => !sub.name.trim())));

    const sectionLabel = activeIsMain
        ? form.type === MULTI_SUB_ACCOUNTS
            ? 'Main Account'
            : 'Basic Information'
        : `Sub Account #${selectedSubAccountIndex + 1}`;

    const dialog = (
            <div className={cn('folio-dialog account-dialog', pageMode && 'folio-dialog--page')} role="dialog" aria-modal={!pageMode} aria-label={editingAccount ? 'Edit Account' : 'Add Account'}>
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">{editingAccount ? 'Edit Account' : 'Add Account'}</h2>
                    {!pageMode && (
                        <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={onClose}>
                            <MdiIcon path={mdiClose} size={22} />
                        </button>
                    )}
                </div>

                <div className="folio-dialog__body account-dialog__body">
                    <aside className="folio-dialog__side account-dialog__side">
                        <div className="account-dialog__type-tabs">
                            <button
                                type="button"
                                className={cn('account-dialog__type-tab', form.type === SINGLE_ACCOUNT && 'account-dialog__type-tab--active')}
                                disabled={!!editingAccount}
                                onClick={() => changeType(SINGLE_ACCOUNT)}
                            >
                                Single Account
                            </button>
                            <button
                                type="button"
                                className={cn('account-dialog__type-tab', form.type === MULTI_SUB_ACCOUNTS && 'account-dialog__type-tab--active')}
                                disabled={!!editingAccount}
                                onClick={() => changeType(MULTI_SUB_ACCOUNTS)}
                            >
                                Multi Sub-accounts
                            </button>
                        </div>

                        <hr className="folio-dialog__divider" />

                        <div className="account-dialog__section-tabs">
                            {form.type === MULTI_SUB_ACCOUNTS ? (
                                <>
                                    <button
                                        type="button"
                                        className={cn(
                                            'account-dialog__section-tab',
                                            activeIsMain && 'account-dialog__section-tab--active',
                                        )}
                                        onClick={() => setSelectedSubAccountIndex(-1)}
                                    >
                                        Main Account
                                    </button>
                                    {form.subAccounts.map((sub, index) => (
                                        <div key={sub.id ?? `sub-${index}`} className="account-dialog__section-tab-row">
                                            <button
                                                type="button"
                                                className={cn(
                                                    'account-dialog__section-tab',
                                                    selectedSubAccountIndex === index && 'account-dialog__section-tab--active',
                                                )}
                                                onClick={() => setSelectedSubAccountIndex(index)}
                                            >
                                                Sub Account #{index + 1}
                                            </button>
                                            <button
                                                type="button"
                                                className="account-dialog__section-remove"
                                                aria-label={`Remove sub account ${index + 1}`}
                                                onClick={() => removeSubAccount(index)}
                                            >
                                                <MdiIcon path={mdiDeleteOutline} size={18} />
                                            </button>
                                        </div>
                                    ))}
                                    <button type="button" className="account-dialog__add-sub" onClick={addSubAccount}>
                                        <MdiIcon path={mdiPlus} size={18} />
                                        Add Sub-account
                                    </button>
                                </>
                            ) : (
                                <button type="button" className="account-dialog__section-tab account-dialog__section-tab--active">
                                    Basic Information
                                </button>
                            )}
                        </div>
                    </aside>

                    <div className="folio-dialog__content account-dialog__content">
                        {loading ? (
                            <span className="text-body-medium">Loading account…</span>
                        ) : (
                            <div className="account-dialog__grid">
                                <div className="account-dialog__section-caption">{sectionLabel}</div>

                                <fieldset className="account-field account-field--full">
                                    <legend>{activeIsMain ? 'Account Name' : 'Sub-account Name'}</legend>
                                    <input
                                        className="account-field__control"
                                        type="text"
                                        maxLength={64}
                                        autoComplete="off"
                                        placeholder={activeIsMain ? 'Your account name' : 'Your sub-account name'}
                                        value={activeAccount.name}
                                        onChange={(event) => updateActive('name', event.target.value)}
                                    />
                                </fieldset>

                                {activeIsMain && (
                                    <MenuField
                                        full
                                        label="Account Category"
                                        value={form.category}
                                        options={categoryOptions}
                                        disabled={!!editingAccount}
                                        onChange={changeCategory}
                                    />
                                )}

                                <MenuField
                                    label={activeIsMain ? 'Account Icon' : 'Sub-account Icon'}
                                    value={activeAccount.icon}
                                    options={iconOptions}
                                    onChange={(value) => {
                                        updateActive('icon', value);
                                        updateActive('iconType', 0);
                                    }}
                                />

                                <ColorField
                                    label={activeIsMain ? 'Account Color' : 'Sub-account Color'}
                                    value={activeAccount.color}
                                    onChange={(value) => updateActive('color', value)}
                                />

                                <MenuField
                                    full
                                    label="Currency"
                                    value={activeAccount.currency}
                                    options={currencyOptions}
                                    valueContent={
                                        <>
                                            <span className="min-w-0 flex-1 truncate">{currencyName(activeAccount.currency)}</span>
                                            <span className="account-menu-code">{activeAccount.currency}</span>
                                        </>
                                    }
                                    onChange={(value) => updateActive('currency', value)}
                                />

                                <fieldset className="account-field account-field--full account-field--amount">
                                    <legend>{isCreditCard ? 'Outstanding Balance' : 'Balance'}</legend>
                                    <div className="account-amount">
                                        <span className="account-amount__symbol">{currencySymbol(activeAccount.currency)}</span>
                                        <input
                                            className="account-amount__input"
                                            type="number"
                                            step="0.01"
                                            value={activeAccount.balance}
                                            onChange={(event) => updateActive('balance', event.target.value)}
                                        />
                                    </div>
                                </fieldset>

                                {isCreditCard && (
                                    <>
                                        <fieldset className="account-field">
                                            <legend>Bank Name</legend>
                                            <input
                                                className="account-field__control"
                                                type="text"
                                                maxLength={64}
                                                autoComplete="off"
                                                placeholder="Bank Name"
                                                value={activeAccount.creditCardBankName}
                                                onChange={(event) => updateActive('creditCardBankName', event.target.value)}
                                            />
                                        </fieldset>

                                        <fieldset className="account-field">
                                            <legend>Card Name</legend>
                                            <input
                                                className="account-field__control"
                                                type="text"
                                                maxLength={64}
                                                autoComplete="off"
                                                placeholder="Card Name"
                                                value={activeAccount.creditCardCardName}
                                                onChange={(event) => updateActive('creditCardCardName', event.target.value)}
                                            />
                                        </fieldset>

                                        <button
                                            type="button"
                                            className="account-dialog__card-details-toggle"
                                            onClick={() => setShowAdvancedCardDetails((current) => !current)}
                                        >
                                            {showAdvancedCardDetails ? 'Hide Advanced Card Details' : 'Advanced Card Details'}
                                        </button>

                                        {showAdvancedCardDetails && (
                                            <>
                                                <fieldset className="account-field">
                                                    <legend>Last Four Digits</legend>
                                                    <input
                                                        className="account-field__control"
                                                        type="text"
                                                        inputMode="numeric"
                                                        maxLength={4}
                                                        autoComplete="off"
                                                        placeholder="Last Four Digits"
                                                        value={activeAccount.creditCardLastFourDigits}
                                                        onChange={(event) => updateActive('creditCardLastFourDigits', event.target.value)}
                                                    />
                                                </fieldset>

                                                <fieldset className="account-field">
                                                    <legend>Cardholder Name</legend>
                                                    <input
                                                        className="account-field__control"
                                                        type="text"
                                                        maxLength={64}
                                                        autoComplete="off"
                                                        placeholder="Cardholder Name"
                                                        value={activeAccount.creditCardCardholderName}
                                                        onChange={(event) => updateActive('creditCardCardholderName', event.target.value)}
                                                    />
                                                </fieldset>

                                                <MenuField
                                                    label="Expiration Month"
                                                    value={activeAccount.creditCardExpireMonth}
                                                    options={expireMonthOptions}
                                                    onChange={(value) => updateActive('creditCardExpireMonth', value)}
                                                />

                                                <MenuField
                                                    label="Expiration Year"
                                                    value={activeAccount.creditCardExpireYear}
                                                    options={expireYearOptions}
                                                    onChange={(value) => updateActive('creditCardExpireYear', value)}
                                                />
                                            </>
                                        )}

                                        <fieldset className="account-field account-field--amount">
                                            <legend>Credit Limit</legend>
                                            <div className="account-amount">
                                                <span className="account-amount__symbol">{currencySymbol(form.currency)}</span>
                                                <input
                                                    className="account-amount__input"
                                                    type="number"
                                                    step="0.01"
                                                    value={activeIsMain ? form.creditCardLimit : '0.00'}
                                                    disabled={!activeIsMain}
                                                    onChange={(event) => updateMain('creditCardLimit', event.target.value)}
                                                />
                                            </div>
                                        </fieldset>

                                        <div className="account-dialog__switch-slot">
                                            <SwitchField
                                                label="Physical Card"
                                                hint="Turn off if this account is only a shared credit limit container, not a physical card"
                                                checked={activeIsMain ? form.creditCardIsEntityCard : true}
                                                disabled={!activeIsMain}
                                                onChange={(checked) => updateMain('creditCardIsEntityCard', checked)}
                                            />
                                        </div>

                                        <fieldset className="account-field">
                                            <legend>Bank limit in this card currency</legend>
                                            <input
                                                className="account-field__control"
                                                type="text"
                                                maxLength={64}
                                                autoComplete="off"
                                                placeholder="Bank limit in this card currency"
                                                value={activeAccount.creditCardCurrencyLimit}
                                                onChange={(event) => updateActive('creditCardCurrencyLimit', event.target.value)}
                                            />
                                            <p className="account-field__hint">
                                                The same shared pool limit stated by the bank in this card currency
                                            </p>
                                        </fieldset>

                                        <MenuField
                                            label="Statement Date"
                                            value={activeAccount.creditCardStatementDate}
                                            options={monthDayOptions}
                                            onChange={(value) => updateActive('creditCardStatementDate', value)}
                                        />

                                        <div className="account-dialog__switch-slot">
                                            <SwitchField
                                                label="Include Statement Date Transactions"
                                                hint="When enabled, transactions on the statement date are included in the current bill; otherwise they are included in the next bill"
                                                checked={activeAccount.creditCardStatementDateIncludeTransaction}
                                                onChange={(checked) => updateActive('creditCardStatementDateIncludeTransaction', checked)}
                                            />
                                        </div>

                                        <MenuField
                                            label="Final Repayment Date"
                                            value={String(activeAccount.creditCardRepaymentDateType)}
                                            options={repaymentDateTypeOptions.map((option) => ({
                                                value: String(option.value),
                                                label: option.label,
                                            }))}
                                            onChange={(value) => updateActive('creditCardRepaymentDateType', Number(value))}
                                        />

                                        {activeAccount.creditCardRepaymentDateType === 1 && (
                                            <MenuField
                                                label="Days After Statement Date"
                                                value={activeAccount.creditCardRepaymentDaysAfterStatement}
                                                options={percentDayOptions}
                                                onChange={(value) => updateActive('creditCardRepaymentDaysAfterStatement', value)}
                                            />
                                        )}

                                        {activeAccount.creditCardRepaymentDateType === 2 && (
                                            <MenuField
                                                label="Repayment Day of Month"
                                                value={activeAccount.creditCardRepaymentDayOfMonth}
                                                options={monthDayOptions}
                                                onChange={(value) => updateActive('creditCardRepaymentDayOfMonth', value)}
                                            />
                                        )}

                                        <div className="account-dialog__notifications">
                                            <div className="account-dialog__section-caption">Email Notifications</div>
                                            <SwitchField
                                                label="Statement Date Reminder"
                                                hint="Send an email on each statement date"
                                                checked={activeAccount.creditCardStatementReminderEnabled}
                                                onChange={(checked) => updateActive('creditCardStatementReminderEnabled', checked)}
                                            />
                                            <SwitchField
                                                label="Statement Email"
                                                hint="Send an email containing all transactions of the just-ended billing cycle"
                                                checked={activeAccount.creditCardStatementEmailEnabled}
                                                onChange={(checked) => updateActive('creditCardStatementEmailEnabled', checked)}
                                            />
                                            <SwitchField
                                                label="Repayment Date Reminder"
                                                hint="Send an email before and on each repayment date"
                                                checked={activeAccount.creditCardRepaymentReminderEnabled}
                                                onChange={(checked) => updateActive('creditCardRepaymentReminderEnabled', checked)}
                                            />
                                            {activeAccount.creditCardRepaymentReminderEnabled && (
                                                <MenuField
                                                    label="Days Before Repayment Date"
                                                    value={activeAccount.creditCardRepaymentReminderDaysBefore}
                                                    options={percentDayOptions}
                                                    onChange={(value) => updateActive('creditCardRepaymentReminderDaysBefore', value)}
                                                />
                                            )}
                                            {notificationsEnabled && (
                                                <MenuField
                                                    label="Notification Time"
                                                    value={String(activeAccount.creditCardNotificationMinutesOfDay)}
                                                    options={notificationTimeOptions}
                                                    onChange={(value) =>
                                                        updateActive('creditCardNotificationMinutesOfDay', Number(value))
                                                    }
                                                />
                                            )}
                                        </div>
                                    </>
                                )}

                                <fieldset className="account-field account-field--full account-field--textarea">
                                    <legend>Description</legend>
                                    <textarea
                                        className="account-field__control"
                                        rows={3}
                                        maxLength={255}
                                        placeholder={
                                            activeIsMain
                                                ? 'Your account description (optional)'
                                                : 'Your sub-account description (optional)'
                                        }
                                        value={activeAccount.comment}
                                        onChange={(event) => updateActive('comment', event.target.value)}
                                    />
                                </fieldset>

                                {editingAccount && activeIsMain && (
                                    <div className="account-dialog__switch-slot account-field--full">
                                        <SwitchField
                                            label="Visible"
                                            checked={!form.hidden}
                                            onChange={(checked) => updateMain('hidden', !checked)}
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {!pageMode && (
                    <div className="folio-dialog__footer">
                        <button type="button" className="folio-btn folio-btn--primary" disabled={invalid} onClick={submit}>
                            {submitting ? 'Saving…' : editingAccount ? 'Save' : 'Add'}
                        </button>
                    </div>
                )}
            </div>
    );

    if (pageMode) {
        return (
            <>
                <MobileNavbarPortal>
                    <button
                        type="button"
                        className="mobile-icon-button mobile-icon-button--primary"
                        aria-label="Save account"
                        disabled={invalid || submitting}
                        onClick={submit}
                    >
                        <MdiIcon path={mdiCheck} size={22} />
                    </button>
                </MobileNavbarPortal>
                <div className="mobile-detail-page">
                    {dialog}
                </div>
            </>
        );
    }

    return (
        <div className="folio-dialog-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            {dialog}
        </div>
    );
}

function ItemIconPreview({ iconId, color }: { iconId: string; color: string }) {
    const icon = ALL_ACCOUNT_ICONS[iconId];

    if (!icon) {
        // A user-custom icon id (stored with iconType 1): render the actual
        // uploaded image through the shared icon component, like the Vue app.
        return <ItemIcon type="account" iconType={IconType.UserCustom} iconId={iconId} size={20} />;
    }

    return (
        <span className="account-icon-preview" style={{ color: `#${color}` }}>
            <i className={icon.icon} aria-hidden="true" />
        </span>
    );
}
