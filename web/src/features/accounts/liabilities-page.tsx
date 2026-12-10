import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { PageLayout } from '@/components/desktop/page-layout';
import { ItemIcon } from '@/components/base/item-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { cn } from '@/shared/lib/utils';
import { listAccounts } from '@/api/accounts';
import type { AccountInfoResponse } from '@/api/types';
import { countCents, formatMoney, sumCents } from '@/shared/lib/money';
import { ACCOUNT_CATEGORIES, categoryIdForBackendCategory } from './account-categories';
import { useAppPreferences } from '@/lib/app-preferences';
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
    const totalLiabilities = -sumCents(liabilities.map((account) => account.balance));
    const totalAssets = sumCents(accounts.filter((account) => account.isAsset).map((account) => account.balance));
    const availableCredit = sumCents(
        liabilities.map((account) => {
            const limit = countCents(account.creditCardLimit ?? 0);
            return limit > 0 ? Math.max(0, limit - Math.abs(countCents(account.balance))) : 0;
        }),
    );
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
                const balance = sumCents(categoryAccounts.map((account) => account.balance));
                const display = category.isLiability ? Math.abs(balance) : balance;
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
                    <span className="folio-stat-amount">{mask(formatMoney(totalLiabilities))}</span>
                    {availableCredit !== 0 && (
                        <>
                            <span className="mx-2 h-5 w-px" style={{ background: 'rgba(var(--ebk-border), 0.18)' }} />
                            <span className="text-body-medium text-medium-emphasis">Current Unsettled Balance</span>
                            <span className="folio-stat-amount">{mask(formatMoney(availableCredit))}</span>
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
                                        {mask(formatMoney(-sumCents(section.accounts.map((account) => account.balance))))}
                                    </span>
                                </header>

                                <div className="grid gap-3 md:grid-cols-2">
                                    {section.accounts.map((account) => {
                                        const selectedSub = account.subAccounts?.find((sub) => sub.id === activeSubAccount[account.id]);
                                        const displayAccount = selectedSub ?? account;
                                        const isGroupAll = account.type === MULTI_SUB_ACCOUNTS && !selectedSub;
                                        const balance = countCents(displayAccount.balance);
                                        const limit = countCents(displayAccount.creditCardLimit ?? 0);
                                        const cardAvailableCredit = limit > 0 ? Math.max(0, limit - Math.abs(balance)) : 0;
                                        const currencyLabel =
                                            account.type === MULTI_SUB_ACCOUNTS && !selectedSub
                                                ? Array.from(new Set((account.subAccounts ?? []).map((sub) => sub.currency))).join('/') || account.currency
                                                : displayAccount.currency;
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
                                                            {mask(formatMoney(Math.abs(balance), displayAccount.currency))}
                                                        </div>
                                                    </div>
                                                    {account.category === CREDIT_CARD_CATEGORY && limit > 0 && (
                                                        <div>
                                                            <div className="text-body-medium text-medium-emphasis">Available Credit</div>
                                                            <div className="text-body-large">
                                                                {mask(formatMoney(cardAvailableCredit, displayAccount.currency))}
                                                            </div>
                                                        </div>
                                                    )}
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
