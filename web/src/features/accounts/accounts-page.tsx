import { useMemo, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { PageLayout } from '@/components/desktop/page-layout';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import {
    mdiBankTransfer,
    mdiCalculatorVariantOutline,
    mdiDotsVertical,
    mdiDeleteOutline,
    mdiDotsHorizontalCircleOutline,
    mdiDrag,
    mdiEyeOffOutline,
    mdiEyeOutline,
    mdiInvoiceListOutline,
    mdiListBoxOutline,
    mdiPencilOutline,
    mdiPlus,
    mdiRefresh,
} from '@mdi/js';
import {
    ACCOUNT_CATEGORIES,
    DEMO_ACCOUNTS,
    NET_ASSETS,
    TOTAL_ASSETS,
    TOTAL_LIABILITIES,
    categoryBalance,
    formatMoney,
} from '@/features/accounts/demo-data';

export function AccountListPage() {
    const [activeCategoryId, setActiveCategoryId] = useState(ACCOUNT_CATEGORIES[0].id);
    const [showBalance, setShowBalance] = useState(true);

    const activeCategory = ACCOUNT_CATEGORIES.find((category) => category.id === activeCategoryId) ?? ACCOUNT_CATEGORIES[0];
    const accounts = useMemo(
        () => DEMO_ACCOUNTS.filter((account) => account.categoryId === activeCategory.id),
        [activeCategory.id],
    );
    const categoryTotal = categoryBalance(activeCategory.id);
    const categoryDisplayTotal = activeCategory.isLiability ? Math.abs(categoryTotal) : categoryTotal;
    const availableCredit = accounts.reduce((sum, account) => sum + (account.availableCredit ?? 0), 0);

    const mask = (value: string) => (showBalance ? value : '••••••');

    const navItems = (
        <>
            <div className="mx-2 mb-2">
                <span className="text-body-medium">Net assets</span>
                <div className="text-body-large text-primary text-truncate mt-1 mb-2">{mask(formatMoney(NET_ASSETS))}</div>

                <a
                    href="#"
                    className="account-summary-link"
                    onClick={(event) => event.preventDefault()}
                >
                    <span className="text-body-medium">Total liabilities</span>
                    <div className="text-body-large text-expense text-truncate mt-1 mb-2">{mask(formatMoney(TOTAL_LIABILITIES))}</div>
                </a>

                <span className="text-body-medium">Total assets</span>
                <div className="text-body-large mt-1">{mask(formatMoney(TOTAL_ASSETS))}</div>
            </div>

            <hr className="folio-divider" />

            {ACCOUNT_CATEGORIES.map((category) => {
                const balance = categoryBalance(category.id);
                const display = category.isLiability ? Math.abs(balance) : balance;
                return (
                    <li key={category.id} className="nav-link">
                        <a
                            href="#"
                            className={cn(category.id === activeCategory.id && 'router-link-exact-active')}
                            aria-current={category.id === activeCategory.id ? 'page' : undefined}
                            onClick={(event) => {
                                event.preventDefault();
                                setActiveCategoryId(category.id);
                            }}
                        >
                            <span
                                className="folio-item-icon"
                                style={{ background: 'rgba(var(--v-theme-on-surface), 0.05)' }}
                            >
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
                    <span>Account List</span>
                    <button type="button" className="folio-btn ms-3">
                        <MdiIcon path={mdiPlus} size={18} /> Add
                    </button>
                    <button type="button" className="folio-btn folio-btn--icon ms-2" aria-label="Refresh">
                        <MdiIcon path={mdiRefresh} size={22} />
                    </button>
                    <div className="ms-auto">
                        <Menu
                            trigger={({ toggle }) => (
                                <button type="button" className="folio-btn folio-btn--icon" aria-label="More" onClick={toggle}>
                                    <MdiIcon path={mdiDotsVertical} size={20} />
                                </button>
                            )}
                            align="end"
                        >
                            {(close) => (
                                <>
                                    <button type="button" className="folio-menu__item" onClick={close}>
                                        <MdiIcon path={mdiEyeOutline} size={18} />
                                        Show Hidden Accounts
                                    </button>
                                    <button type="button" className="folio-menu__item" onClick={close}>
                                        <MdiIcon path={mdiCalculatorVariantOutline} size={18} />
                                        Set Accounts Included in Total
                                    </button>
                                </>
                            )}
                        </Menu>
                    </div>
                </div>

                <div className="flex items-center gap-3 px-[18px] pb-4">
                    <span className="text-body-large">
                        {activeCategory.isLiability ? 'Outstanding Balance' : 'Balance'}
                    </span>
                    <span className="folio-stat-amount ms-2">{mask(formatMoney(categoryDisplayTotal))}</span>
                    {activeCategory.id === 'credit-card' && availableCredit > 0 && (
                        <>
                            <span className="mx-2 h-5 w-px" style={{ background: 'rgba(var(--ebk-border), 0.18)' }} />
                            <span className="text-body-large">Available Credit</span>
                            <span className="folio-stat-amount ms-2">{mask(formatMoney(availableCredit))}</span>
                        </>
                    )}
                    <button
                        type="button"
                        className="folio-btn folio-btn--icon ms-1"
                        aria-label={showBalance ? 'Hide Account Balance' : 'Show Account Balance'}
                        onClick={() => setShowBalance((value) => !value)}
                    >
                        <MdiIcon path={showBalance ? mdiEyeOffOutline : mdiEyeOutline} size={20} />
                    </button>
                </div>

                <div className="px-[18px] pb-5">
                    {accounts.length === 0 && (
                        <span className="text-body-medium">No available account</span>
                    )}
                    {accounts.map((account) => {
                        const displayBalance = activeCategory.isLiability ? Math.abs(account.balance) : account.balance;
                        return (
                            <article key={account.id} className="folio-account-card mb-4 rounded-[var(--ebk-radius-lg)] border border-[rgba(var(--ebk-border),0.08)]">
                                <div className="folio-account-card__title">
                                    <span
                                        className="folio-icon-badge"
                                        style={{ background: `${account.color}1f`, color: account.color }}
                                    >
                                        <MdiIcon path={activeCategory.icon} size={24} />
                                    </span>
                                    <span className="folio-account-card__name">{account.name}</span>
                                    <small className="folio-account-card__currency">{account.currency}</small>
                                    {account.repaid && <small className="text-income">Repaid</small>}
                                    <span className="ms-auto opacity-40">
                                        <MdiIcon path={mdiDrag} size={20} />
                                    </span>
                                </div>

                                {account.comment && <div className="mt-2 text-body-medium text-medium-emphasis">{account.comment}</div>}

                                <hr className="folio-divider my-3" />

                                <div className="folio-account-card__toolbar">
                                    <button type="button" className="folio-btn">
                                        <MdiIcon path={mdiListBoxOutline} size={18} /> Transaction List
                                    </button>
                                    <button type="button" className="folio-btn">
                                        <MdiIcon path={mdiInvoiceListOutline} size={18} /> Reconciliation Statement
                                    </button>
                                    {activeCategory.id === 'credit-card' && (
                                        <button type="button" className="folio-btn">
                                            <MdiIcon path={mdiBankTransfer} size={18} /> Mark as Repaid
                                        </button>
                                    )}
                                    <Menu
                                        trigger={({ toggle }) => (
                                            <button type="button" className="folio-btn" onClick={toggle}>
                                                <MdiIcon path={mdiDotsHorizontalCircleOutline} size={18} /> More
                                            </button>
                                        )}
                                    >
                                        {(close) => (
                                            <>
                                                <button type="button" className="folio-menu__item" onClick={close}>
                                                    <MdiIcon path={mdiEyeOffOutline} size={18} /> Hide
                                                </button>
                                                <button type="button" className="folio-menu__item" onClick={close}>
                                                    <MdiIcon path={mdiPencilOutline} size={18} /> Edit
                                                </button>
                                                <button type="button" className="folio-menu__item" onClick={close}>
                                                    <MdiIcon path={mdiListBoxOutline} size={18} /> Move All Transactions
                                                </button>
                                                <button type="button" className="folio-menu__item" onClick={close}>
                                                    <MdiIcon path={mdiDeleteOutline} size={18} /> Delete
                                                </button>
                                            </>
                                        )}
                                    </Menu>

                                    <span className="folio-account-card__balance ms-auto">
                                        {activeCategory.id === 'credit-card' && (
                                            <span className="me-3 text-body-medium text-medium-emphasis">Outstanding Balance</span>
                                        )}
                                        {mask(formatMoney(displayBalance))}
                                    </span>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </section>
        </PageLayout>
    );
}
