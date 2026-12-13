import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { PageLayout } from '@/components/desktop/page-layout';
import { ItemIcon } from '@/components/base/item-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { cn } from '@/shared/lib/utils';
import { listAccounts } from '@/api/accounts';
import type { AccountInfoResponse } from '@/api/types';
import type { BigDecimal } from '@/core/numeral.ts';
import { countCents, formatMoney, sumCents } from '@/shared/lib/money';
import { ACCOUNT_CATEGORIES, categoryIdForBackendCategory } from './account-categories';
import { useAppPreferences } from '@/lib/app-preferences';
import { calculateAccountSummaryTotals, useExchangeRateMap } from '@/lib/account-balance-summary';
import { getAccountDisplayBalance, sumAccountDisplayBalances } from '@/lib/account-display-balance';
import { useCreditCardCycleAmounts } from './credit-card-cycle-data';
import { useAuthStore } from '@/stores/auth';
import { mdiEyeOffOutline, mdiEyeOutline, mdiListBoxOutline, mdiRefresh } from '@mdi/js';

const CREDIT_CARD_CATEGORY = 3;
const MULTI_SUB_ACCOUNTS = 2;

export function LiabilitiesPage() {
    const navigate = useNavigate();
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeSubAccount, setActiveSubAccount] = useState<Record<string, string>>({});
    const [preferences, updatePreferences] = useAppPreferences();

    const showBalance = preferences.showAccountBalance;

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const rows = await listAccounts({ visibleOnly: true });
            setAccounts(rows);
            setActiveSubAccount((current) => {
                const next: Record<string, string> = {};
                for (const account of rows) {
                    const selected = current[account.id];
                    if (account.type === MULTI_SUB_ACCOUNTS && selected && account.subAccounts?.some((sub) => sub.id === selected)) {
                        next[account.id] = selected;
                    }
                }
                return next;
            });
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load liabilities');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const liabilities = useMemo(() => accounts.filter((account) => account.isLiability), [accounts]);
    const rateMap = useExchangeRateMap();
    const defaultCurrency = useAuthStore((state) => state.user?.defaultCurrency ?? 'USD');
    const summary = calculateAccountSummaryTotals(accounts, rateMap, defaultCurrency, new Set<string>());
    const totalLiabilities = summary.totalLiabilities;
    const totalAssets = summary.totalAssets;
    const availableCredit = sumCents(
        liabilities.map((account) => {
            const limit = countCents(account.creditCardLimit ?? 0);
            const used = getAccountDisplayBalance(account, rateMap, defaultCurrency)?.amountCents ?? 0;
            return limit > 0 ? Math.max(0, limit - used) : 0;
        }),
    );

    const cycle = useCreditCardCycleAmounts(accounts);
    const hasPreviousCycleAmounts = Object.keys(cycle.previousCycleAmounts).length > 0;
    const hasCurrentCycleAmounts = Object.keys(cycle.currentCycleAmounts).length > 0;

    function convertCycleAmount(amountText: string, currency: string): number | null {
        if (currency === defaultCurrency) {
            return Number(amountText);
        }

        const fromRate = rateMap.get(currency);
        const toRate = rateMap.get(defaultCurrency);

        if (!fromRate || !toRate) {
            return null;
        }

        return Number(amountText) * toRate / fromRate;
    }

    function getCycleAmount(amounts: Record<string, BigDecimal>, account: AccountInfoResponse, selectedSubId: string | undefined): { amountText: string; currency: string } | null {
        if (selectedSubId && account.subAccounts) {
            const subAccount = account.subAccounts.find((sub) => sub.id === selectedSubId);

            if (!subAccount || !amounts[subAccount.id]) {
                return null;
            }

            return { amountText: amounts[subAccount.id].toString(), currency: subAccount.currency };
        }

        if (account.type === MULTI_SUB_ACCOUNTS) {
            let total = 0;

            for (const subAccount of account.subAccounts ?? []) {
                const subAmount = amounts[subAccount.id];

                if (!subAmount) {
                    continue;
                }

                const converted = convertCycleAmount(subAmount.toString(), subAccount.currency);

                if (converted !== null) {
                    total += converted;
                }
            }

            return { amountText: String(total), currency: defaultCurrency };
        }

        const amount = amounts[account.id];

        if (!amount) {
            return null;
        }

        return { amountText: amount.toString(), currency: account.currency };
    }

    function formatCycleAmount(amounts: Record<string, BigDecimal>, account: AccountInfoResponse, selectedSubId: string | undefined): string | null {
        const result = getCycleAmount(amounts, account, selectedSubId);

        if (!result) {
            return null;
        }

        if (!showBalance) {
            return '••••••';
        }

        return formatMoney(result.amountText, result.currency);
    }

    function totalCycleAmount(amounts: Record<string, BigDecimal>): string {
        if (!showBalance) {
            return '••••••';
        }

        let total = 0;

        for (const account of accounts) {
            if (account.category !== CREDIT_CARD_CATEGORY) {
                continue;
            }

            const result = getCycleAmount(amounts, account, undefined);

            if (!result) {
                continue;
            }

            const converted = convertCycleAmount(result.amountText, result.currency);

            if (converted !== null) {
                total += converted;
            }
        }

        return formatMoney(String(total), defaultCurrency);
    }

    const mask = (value: string) => (showBalance ? value : '••••••');

    const sections = ACCOUNT_CATEGORIES.filter((category) => category.isLiability).map((category) => ({
        category,
        accounts: liabilities.filter((account) => categoryIdForBackendCategory(account.category) === category.id),
    }));

    const navItems = (
        <>
            <div className="mx-2 mb-2">
                <span className="text-body-medium">Net assets</span>
                <div className="text-body-large text-primary text-truncate mt-1 mb-2">{mask(formatMoney(totalAssets - totalLiabilities))}</div>

                <a
                    href="/account/liabilities"
                    className="account-summary-link router-link-exact-active"
                    onClick={(event) => {
                        event.preventDefault();
                        navigate('/account/liabilities');
                    }}
                >
                    <span className="text-body-medium">Total liabilities</span>
                    <div className="text-body-large text-expense text-truncate mt-1 mb-2">{mask(formatMoney(totalLiabilities))}</div>
                </a>

                <span className="text-body-medium">Total assets</span>
                <div className="text-body-large mt-1">{mask(formatMoney(totalAssets))}</div>
            </div>

            <hr className="folio-divider" />

            {ACCOUNT_CATEGORIES.map((category) => {
                const categoryAccounts = accounts.filter((account) => categoryIdForBackendCategory(account.category) === category.id);
                if (preferences.hideCategoriesWithoutAccounts && categoryAccounts.length === 0) {
                    return null;
                }
                const display = sumAccountDisplayBalances(categoryAccounts, rateMap, defaultCurrency).amountCents;
                return (
                    <li key={category.id} className="nav-link">
                        <a
                            href={`/account/list?categoryType=${category.backendCategory}`}
                            onClick={(event) => {
                                event.preventDefault();
                                navigate(`/account/list?categoryType=${category.backendCategory}`);
                            }}
                        >
                            <span className="folio-item-icon" style={{ background: 'rgba(var(--v-theme-on-surface), 0.05)' }}>
                                <MdiIcon path={category.icon} size={20} />
                            </span>
                            <div className="nav-item-title flex flex-col">
                                <small className="smaller text-truncate text-start">{mask(formatMoney(display))}</small>
                                <span className="text-body-medium text-truncate text-start">{category.name}</span>
                            </div>
                        </a>
                    </li>
                );
            })}
        </>
    );

    return (
        <PageLayout navItems={navItems} navItemsClassName="account-category-tabs my-3">
            <section className="folio-panel min-h-[780px]">
                <div className="folio-panel__title">
                    <span>Total liabilities</span>
                    <button
                        type="button"
                        className="folio-btn folio-btn--icon ms-auto"
                        aria-label={showBalance ? 'Hide Account Balance' : 'Show Account Balance'}
                        onClick={() => updatePreferences({ showAccountBalance: !showBalance })}
                    >
                        <MdiIcon path={showBalance ? mdiEyeOffOutline : mdiEyeOutline} size={20} />
                    </button>
                    <button type="button" className="folio-btn folio-btn--icon ms-2" aria-label="Refresh" onClick={() => void load()}>
                        <MdiIcon path={mdiRefresh} size={22} />
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 px-[18px] pb-4">
                    <span className="text-body-medium text-medium-emphasis">Previous Unsettled Balance</span>
                    <span className="folio-stat-amount">{hasPreviousCycleAmounts ? totalCycleAmount(cycle.previousCycleAmounts) : mask(formatMoney(totalLiabilities))}</span>
                    {(hasCurrentCycleAmounts || availableCredit !== 0) && (
                        <>
                            <span className="mx-2 h-5 w-px" style={{ background: 'rgba(var(--ebk-border), 0.18)' }} />
                            <span className="text-body-medium text-medium-emphasis">Current Unsettled Balance</span>
                            <span className="folio-stat-amount">{hasCurrentCycleAmounts ? totalCycleAmount(cycle.currentCycleAmounts) : mask(formatMoney(availableCredit))}</span>
                        </>
                    )}
                </div>

                <div className="px-[18px] pb-5">
                    {loading && <span className="text-body-medium">Loading liabilities…</span>}
                    {!loading && liabilities.length === 0 && <span className="text-body-medium">No available account</span>}

                    {sections.map((section) =>
                        section.accounts.length === 0 ? null : (
                            <section key={section.category.id} className="mb-6">
                                <header className="mb-3 flex items-center gap-2">
                                    <span className="folio-item-icon" style={{ background: 'rgba(var(--v-theme-on-surface), 0.05)' }}>
                                        <MdiIcon path={section.category.icon} size={20} />
                                    </span>
                                    <h2 className="text-body-large">{section.category.name}</h2>
                                    <span className="ms-auto text-body-large">
                                        {mask(formatMoney(sumAccountDisplayBalances(section.accounts, rateMap, defaultCurrency).amountCents))}
                                    </span>
                                </header>

                                <div className="grid gap-3 md:grid-cols-2">
                                    {section.accounts.map((account) => {
                                        const selectedSub = account.subAccounts?.find((sub) => sub.id === activeSubAccount[account.id]);
                                        const displayAccount = selectedSub ?? account;
                                        const isGroupAll = account.type === MULTI_SUB_ACCOUNTS && !selectedSub;
                                        const displayBalanceResult = getAccountDisplayBalance(account, rateMap, defaultCurrency, {
                                            selectedSubAccountId: activeSubAccount[account.id],
                                        });
                                        const displayBalance = displayBalanceResult?.amountCents ?? 0;
                                        const displayCurrency = displayBalanceResult?.currency ?? account.currency;
                                        const currencyLabel = displayCurrency;
                                        return (
                                            <article
                                                key={account.id}
                                                className="rounded-[var(--ebk-radius-lg)] border border-[rgba(var(--ebk-border),0.12)] p-4"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className="folio-icon-badge"
                                                        style={{ background: `#${account.color}1f`, color: `#${account.color}` }}
                                                    >
                                                        <MdiIcon path={section.category.icon} size={22} />
                                                    </span>
                                                    <span className="text-body-large">{account.name}</span>
                                                    <small className="text-medium-emphasis">{currencyLabel}</small>
                                                </div>

                                                {account.type === MULTI_SUB_ACCOUNTS && (
                                                    <div className="folio-account-subaccounts">
                                                        <button
                                                            type="button"
                                                            className={cn('folio-btn', isGroupAll && 'folio-btn--primary')}
                                                            onClick={() => setActiveSubAccount((current) => ({ ...current, [account.id]: '' }))}
                                                        >
                                                            All
                                                        </button>
                                                        {(account.subAccounts ?? [])
                                                            .filter((sub) => !sub.hidden)
                                                            .map((sub) => (
                                                                <button
                                                                    key={sub.id}
                                                                    type="button"
                                                                    className={cn('folio-btn', selectedSub?.id === sub.id && 'folio-btn--primary')}
                                                                    onClick={() => setActiveSubAccount((current) => ({ ...current, [account.id]: sub.id }))}
                                                                >
                                                                    <ItemIcon type="account" iconType={sub.iconType} iconId={sub.icon} color={sub.color} size={18} />
                                                                    {sub.name}
                                                                </button>
                                                            ))}
                                                    </div>
                                                )}

                                                {displayAccount.comment && (
                                                    <p className="mt-2 text-body-medium text-medium-emphasis">{displayAccount.comment}</p>
                                                )}

                                                <div className="mt-4 flex flex-wrap items-end gap-4">
                                                    <div>
                                                        <div className="text-body-medium text-medium-emphasis">
                                                            {account.category === CREDIT_CARD_CATEGORY ? 'Previous Unsettled Balance' : 'Outstanding Debt'}
                                                        </div>
                                                        <div className="text-body-large text-expense">
                                                            {account.category === CREDIT_CARD_CATEGORY
                                                                ? (formatCycleAmount(cycle.previousCycleAmounts, account, activeSubAccount[account.id]) ?? mask(formatMoney(displayBalance, displayCurrency)))
                                                                : mask(formatMoney(displayBalance, displayCurrency))}
                                                        </div>
                                                    </div>
                                                    {(() => {
                                                        const currentCycle = formatCycleAmount(cycle.currentCycleAmounts, account, activeSubAccount[account.id]);
                                                        return account.category === CREDIT_CARD_CATEGORY && currentCycle !== null ? (
                                                            <div>
                                                                <div className="text-body-medium text-medium-emphasis">Current Unsettled Balance</div>
                                                                <div className="text-body-large">{currentCycle}</div>
                                                            </div>
                                                        ) : null;
                                                    })()}
                                                </div>

                                                <div className="mt-4 flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        className="folio-btn"
                                                        onClick={() => navigate(`/transaction/list?accountIds=${displayAccount.id}`)}
                                                    >
                                                        <MdiIcon path={mdiListBoxOutline} size={18} /> Transaction List
                                                    </button>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            </section>
                        ),
                    )}
                </div>
            </section>
        </PageLayout>
    );
}
