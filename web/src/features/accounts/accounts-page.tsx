import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { PageLayout } from '@/components/desktop/page-layout';
import { ItemIcon } from '@/components/base/item-icon';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { cn } from '@/shared/lib/utils';
import {
    deleteAccount,
    deleteSubAccount,
    getCreditCardRepaymentStatus,
    hideAccount,
    listAccounts,
    markCreditCardRepaymentPaid,
    moveAccounts,
    unmarkCreditCardRepaymentPaid,
    updateAccountLastReconciledTime,
} from '@/api/accounts';
import type { AccountInfoResponse } from '@/api/types';
import { countCents, formatMoney, sumCents } from '@/shared/lib/money';
import { useSettingsStore } from '@/stores/settings';
import { useAuthStore } from '@/stores/auth';
import { useAppPreferences } from '@/lib/app-preferences';
import { ACCOUNT_CATEGORIES, categoryIdForBackendCategory } from '@/features/accounts/account-categories';
import { AccountDialog } from './account-dialog';
import {
    AccountsIncludedInTotalDialog,
    ClearAllTransactionsDialog,
    ConfirmDeleteAccountDialog,
    MoveAllTransactionsDialog,
    ReconciliationStatementDialog,
    ReshapeAccountDialog,
    reconciliationDateRangeOptions,
} from './account-action-dialogs';
import type { ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import {
    mdiBankTransfer,
    mdiCallSplit,
    mdiCalculatorVariantOutline,
    mdiCheckCircleOutline,
    mdiDeleteOutline,
    mdiDeleteSweepOutline,
    mdiDotsHorizontalCircleOutline,
    mdiDotsVertical,
    mdiDrag,
    mdiEyeOffOutline,
    mdiEyeOutline,
    mdiFolderPlusOutline,
    mdiInvoiceListOutline,
    mdiListBoxOutline,
    mdiPencilOutline,
    mdiPlus,
    mdiReceiptTextCheckOutline,
    mdiRefresh,
    mdiUndo,
} from '@mdi/js';

const CREDIT_CARD_CATEGORY = 3;
const SINGLE_ACCOUNT = 1;
const MULTI_SUB_ACCOUNTS = 2;

type ActionDialog =
    | { kind: 'reconcile'; account: AccountInfoResponse; rangeIndex?: number }
    | { kind: 'move'; account: AccountInfoResponse }
    | { kind: 'clear'; account: AccountInfoResponse }
    | { kind: 'reshape-group'; account: AccountInfoResponse }
    | { kind: 'reshape-split'; account: AccountInfoResponse }
    | { kind: 'included-in-total' }
    | null;

function canMarkCreditCardRepayment(account: AccountInfoResponse | null | undefined): boolean {
    if (!account || account.category !== CREDIT_CARD_CATEGORY || account.creditCardIsEntityCard === false) {
        return false;
    }

    return !!account.creditCardRepaymentReminderEnabled;
}

function isCreditCardRepaymentManuallyPaid(account: AccountInfoResponse | null | undefined): boolean {
    const status = account?.creditCardRepaymentStatus;

    return !!status && status.paid && status.source === 2;
}

export function AccountListPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const excludedAccountIds = useSettingsStore((state) => state.excludedAccountIdsInTotal);
    const useLastReconciledTime = useAuthStore((state) => state.user?.useLastReconciledTime ?? false);
    const [preferences, updatePreferences] = useAppPreferences();
    const [activeCategoryId, setActiveCategoryId] = useState(() => {
        const fromQuery = Number(searchParams.get('categoryType'));
        return ACCOUNT_CATEGORIES.find((category) => category.backendCategory === fromQuery)?.id ?? ACCOUNT_CATEGORIES[0].id;
    });
    const [showHidden, setShowHidden] = useState(false);
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [editor, setEditor] = useState<{ category: number; account: AccountInfoResponse | null } | null>(null);
    const [dialog, setDialog] = useState<ActionDialog>(null);
    const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
    const [activeSubAccount, setActiveSubAccount] = useState<Record<string, string>>({});
    const [orderModified, setOrderModified] = useState(false);
    const dragIndexRef = useRef<number | null>(null);
    const pendingConfirmRef = useRef<(() => Promise<void>) | null>(null);

    const showBalance = preferences.showAccountBalance;

    const loadAccounts = useCallback(async () => {
        setLoading(true);
        try {
            const rows = await listAccounts({ visibleOnly: !showHidden });
            setAccounts(rows);
            setOrderModified(false);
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
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load accounts');
        } finally {
            setLoading(false);
        }
    }, [showHidden]);

    useEffect(() => {
        void loadAccounts();
    }, [loadAccounts]);

    const countedAccounts = useMemo(
        () => accounts.filter((account) => !excludedAccountIds.includes(account.id)),
        [accounts, excludedAccountIds],
    );

    const activeCategory = ACCOUNT_CATEGORIES.find((category) => category.id === activeCategoryId) ?? ACCOUNT_CATEGORIES[0];
    const accountsInCategory = useMemo(
        () => accounts.filter((account) => categoryIdForBackendCategory(account.category) === activeCategory.id),
        [accounts, activeCategory.id],
    );
    const totalAssets = sumCents(countedAccounts.filter((account) => account.isAsset).map((account) => account.balance));
    const totalLiabilities = -sumCents(countedAccounts.filter((account) => account.isLiability).map((account) => account.balance));
    const categoryTotal = sumCents(accountsInCategory.map((account) => account.balance));
    const categoryDisplayTotal = activeCategory.isLiability ? Math.abs(categoryTotal) : categoryTotal;
    const availableCredit = sumCents(
        accountsInCategory.map((account) => {
            const limit = countCents(account.creditCardLimit ?? 0);
            return limit > 0 ? Math.max(0, limit - Math.abs(countCents(account.balance))) : 0;
        }),
    );

    const mask = (value: string) => (showBalance ? value : '••••••');

    function toggleShowBalance(): void {
        updatePreferences({ showAccountBalance: !showBalance });
    }

    function selectCategory(categoryId: string): void {
        setActiveCategoryId(categoryId);
        const category = ACCOUNT_CATEGORIES.find((item) => item.id === categoryId);
        navigate(category ? `/account/list?categoryType=${category.backendCategory}` : '/account/list', { replace: true });
    }

    function selectSubAccount(accountId: string, subAccountId: string): void {
        setActiveSubAccount((current) => ({ ...current, [accountId]: subAccountId }));
    }

    function askConfirm(request: ConfirmDialogRequest, action: () => Promise<void>): void {
        pendingConfirmRef.current = action;
        setConfirmRequest(request);
    }

    async function hideSelectedAccount(account: AccountInfoResponse): Promise<void> {
        try {
            await hideAccount({ id: account.id, hidden: !account.hidden });
            showSnackbarMessage(account.hidden ? 'Account has been shown' : 'Account has been hidden');
            await loadAccounts();
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to update account visibility');
        }
    }

    function askDelete(account: AccountInfoResponse, subAccount?: AccountInfoResponse): void {
        const target = subAccount ?? account;
        askConfirm(
            {
                title: subAccount ? 'Delete Sub-account' : 'Delete Account',
                message: `Are you sure you want to delete the ${subAccount ? 'sub-account' : 'account'} "${target.name}"?`,
                confirmLabel: 'Delete',
            },
            async () => {
                try {
                    if (subAccount) {
                        await deleteSubAccount(subAccount.id);
                    } else {
                        await deleteAccount(account.id);
                    }
                    showSnackbarMessage(subAccount ? 'Sub-account has been deleted' : 'Account has been deleted');
                    await loadAccounts();
                } catch (error) {
                    showSnackbarMessage(error instanceof Error ? error.message : 'Failed to delete account');
                }
            },
        );
    }

    function askUpdateReconciledTime(account: AccountInfoResponse): void {
        askConfirm(
            {
                title: 'Mark as Reconciled',
                message: `Update the last reconciled time of "${account.name}" to now?`,
                confirmLabel: 'Update',
            },
            async () => {
                try {
                    await updateAccountLastReconciledTime({ id: account.id, lastReconciledTime: Math.floor(Date.now() / 1000) });
                    showSnackbarMessage('Last reconciled time has been updated');
                    await loadAccounts();
                } catch (error) {
                    showSnackbarMessage(error instanceof Error ? error.message : 'Failed to update last reconciled time');
                }
            },
        );
    }

    async function toggleRepayment(account: AccountInfoResponse): Promise<void> {
        try {
            const status = account.creditCardRepaymentStatus ?? (await getCreditCardRepaymentStatus({ id: account.id }));
            const paid = !!status?.paid && status.source === 2;
            await (paid
                ? unmarkCreditCardRepaymentPaid({ id: account.id, scheduledDate: status.scheduledDate })
                : markCreditCardRepaymentPaid({ id: account.id, scheduledDate: status.scheduledDate }));
            showSnackbarMessage(paid ? 'Credit card repayment mark has been undone' : 'Credit card bill has been marked as repaid');
            await loadAccounts();
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to update repayment status');
        }
    }

    function handleDrop(target: AccountInfoResponse): void {
        const from = dragIndexRef.current;
        dragIndexRef.current = null;
        const to = accounts.findIndex((account) => account.id === target.id);
        if (from === null || to < 0 || from === to) {
            return;
        }
        setAccounts((current) => {
            const next = [...current];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return next;
        });
        setOrderModified(true);
    }

    async function saveDisplayOrder(): Promise<void> {
        if (!orderModified) {
            return;
        }
        const counters: Record<string, number> = {};
        const orders = accounts.map((account) => {
            const categoryId = categoryIdForBackendCategory(account.category);
            counters[categoryId] = (counters[categoryId] ?? 0) + 1;
            return { id: account.id, displayOrder: counters[categoryId] };
        });
        setLoading(true);
        try {
            await moveAccounts(orders);
            setOrderModified(false);
            await loadAccounts();
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Unable to move account');
        } finally {
            setLoading(false);
        }
    }

    const navItems = (
        <>
            <div className="mx-2 mb-2">
                <span className="text-body-medium">Net assets</span>
                <div className="text-body-large text-primary text-truncate mt-1 mb-2">{mask(formatMoney(totalAssets - totalLiabilities))}</div>

                <a
                    href="/account/liabilities"
                    className="account-summary-link"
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
                            className={cn(category.id === activeCategory.id && 'router-link-exact-active')}
                            aria-current={category.id === activeCategory.id ? 'page' : undefined}
                            onClick={(event) => {
                                event.preventDefault();
                                selectCategory(category.id);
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
                    <button
                        type="button"
                        className="folio-btn ms-3"
                        disabled={loading}
                        onClick={() => setEditor({ category: activeCategory.backendCategory, account: null })}
                    >
                        <MdiIcon path={mdiPlus} size={18} /> Add
                    </button>
                    {orderModified && (
                        <button type="button" className="folio-btn folio-btn--tonal ms-3" disabled={loading} onClick={() => void saveDisplayOrder()}>
                            Save Display Order
                        </button>
                    )}
                    <button type="button" className="folio-btn folio-btn--icon ms-2" aria-label="Refresh" onClick={() => void loadAccounts()}>
                        <MdiIcon path={mdiRefresh} size={22} />
                    </button>
                    <div className="ms-auto">
                        <Menu
                            portal
                            trigger={({ toggle }) => (
                                <button type="button" className="folio-btn folio-btn--icon" aria-label="More" onClick={toggle}>
                                    <MdiIcon path={mdiDotsVertical} size={20} />
                                </button>
                            )}
                            align="end"
                        >
                            {(close) => (
                                <>
                                    <button
                                        type="button"
                                        className="folio-menu__item"
                                        onClick={() => {
                                            close();
                                            setShowHidden((value) => !value);
                                        }}
                                    >
                                        <MdiIcon path={showHidden ? mdiEyeOffOutline : mdiEyeOutline} size={18} />
                                        {showHidden ? 'Hide Hidden Accounts' : 'Show Hidden Accounts'}
                                    </button>
                                    {accounts.length > 0 && (
                                        <button
                                            type="button"
                                            className="folio-menu__item"
                                            onClick={() => {
                                                close();
                                                setDialog({ kind: 'included-in-total' });
                                            }}
                                        >
                                            <MdiIcon path={mdiCalculatorVariantOutline} size={18} />
                                            Set Accounts Included in Total
                                        </button>
                                    )}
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
                        onClick={toggleShowBalance}
                    >
                        <MdiIcon path={showBalance ? mdiEyeOffOutline : mdiEyeOutline} size={20} />
                    </button>
                </div>

                <div className="px-[18px] pb-5">
                    {loading && <span className="text-body-medium">Loading accounts…</span>}
                    {!loading && accountsInCategory.length === 0 && (
                        <span className="text-body-medium">No available account</span>
                    )}
                    {accountsInCategory.map((account) => {
                        const selectedSub = account.subAccounts?.find((sub) => sub.id === activeSubAccount[account.id]);
                        const displayAccount = selectedSub ?? account;
                        const isGroupAll = account.type === MULTI_SUB_ACCOUNTS && !selectedSub;
                        const singleOrSubSelected = account.type === SINGLE_ACCOUNT || !!selectedSub;
                        const canSplitGroup =
                            account.type === MULTI_SUB_ACCOUNTS &&
                            account.category !== CREDIT_CARD_CATEGORY &&
                            (account.subAccounts?.length ?? 0) >= 2;
                        const displayBalance = countCents(displayAccount.balance);
                        const shownBalance = activeCategory.isLiability ? Math.abs(displayBalance) : displayBalance;
                        const creditLimit = countCents(displayAccount.creditCardLimit ?? 0);
                        const accountAvailableCredit =
                            displayAccount.category === CREDIT_CARD_CATEGORY && creditLimit > 0
                                ? Math.max(0, creditLimit - Math.abs(displayBalance))
                                : 0;
                        const repaymentStatus = displayAccount.creditCardRepaymentStatus;
                        const showRepayment =
                            (canMarkCreditCardRepayment(displayAccount) && !repaymentStatus?.paid) ||
                            isCreditCardRepaymentManuallyPaid(displayAccount);
                        const currencyLabel =
                            account.type === MULTI_SUB_ACCOUNTS && !selectedSub
                                ? Array.from(
                                      new Set(
                                          (account.subAccounts ?? [])
                                              .filter((sub) => showHidden || !sub.hidden)
                                              .map((sub) => sub.currency),
                                      ),
                                  ).join('/') || account.currency
                                : displayAccount.currency;
                        const index = accounts.findIndex((item) => item.id === account.id);
                        return (
                            <article
                                key={account.id}
                                className="folio-account-card mb-4 rounded-[var(--ebk-radius-lg)] border border-[rgba(var(--ebk-border),0.08)]"
                                draggable={!loading && accountsInCategory.length > 1}
                                onDragStart={(event) => {
                                    dragIndexRef.current = index;
                                    event.dataTransfer.effectAllowed = 'move';
                                }}
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={() => handleDrop(account)}
                            >
                                <div className="folio-account-card__title">
                                    <span
                                        className="folio-icon-badge"
                                        style={{ background: `#${account.color}1f`, color: `#${account.color}` }}
                                    >
                                        <MdiIcon path={activeCategory.icon} size={24} />
                                    </span>
                                    <span className="folio-account-card__name">{account.name}</span>
                                    <small className="folio-account-card__currency">{currencyLabel}</small>
                                    {repaymentStatus?.paid && (
                                        <small className="folio-account-card__repaid">Repaid</small>
                                    )}
                                    <span
                                        className={cn('ms-auto folio-account-card__drag', accountsInCategory.length <= 1 && 'is-disabled')}
                                        aria-label="Drag to Reorder"
                                        title={accountsInCategory.length > 1 ? 'Drag to Reorder' : undefined}
                                    >
                                        <MdiIcon path={mdiDrag} size={20} />
                                    </span>
                                </div>

                                {account.type === MULTI_SUB_ACCOUNTS && (
                                    <div className="folio-account-subaccounts">
                                        <button
                                            type="button"
                                            className={cn('folio-btn', isGroupAll && 'folio-btn--primary')}
                                            onClick={() => selectSubAccount(account.id, '')}
                                        >
                                            All
                                        </button>
                                        {(account.subAccounts ?? [])
                                            .filter((sub) => showHidden || !sub.hidden)
                                            .map((sub) => (
                                                <button
                                                    key={sub.id}
                                                    type="button"
                                                    className={cn('folio-btn', selectedSub?.id === sub.id && 'folio-btn--primary')}
                                                    onClick={() => selectSubAccount(account.id, sub.id)}
                                                >
                                                    <ItemIcon type="account" iconType={sub.iconType} iconId={sub.icon} color={sub.color} size={18} />
                                                    {sub.name}
                                                </button>
                                            ))}
                                    </div>
                                )}

                                {displayAccount.comment && (
                                    <div className="mt-2 text-body-medium text-medium-emphasis">{displayAccount.comment}</div>
                                )}

                                <hr className="folio-divider my-3" />

                                <div className="folio-account-card__toolbar">
                                    <button
                                        type="button"
                                        className="folio-btn"
                                        onClick={() => navigate(`/transaction/list?accountIds=${displayAccount.id}`)}
                                    >
                                        <MdiIcon path={mdiListBoxOutline} size={18} /> Transaction List
                                    </button>

                                    {singleOrSubSelected && (
                                        <Menu
                                            portal
                                            openOnHover
                                            trigger={() => (
                                                <button
                                                    type="button"
                                                    className="folio-btn"
                                                    onClick={() => setDialog({ kind: 'reconcile', account: displayAccount, rangeIndex: 7 })}
                                                >
                                                    <MdiIcon path={mdiInvoiceListOutline} size={18} /> Reconciliation Statement
                                                </button>
                                            )}
                                        >
                                            {(close) => (
                                                <>
                                                    {reconciliationDateRangeOptions(displayAccount).map((option) => (
                                                        <button
                                                            key={option.index}
                                                            type="button"
                                                            className="folio-menu__item"
                                                            onClick={() => {
                                                                close();
                                                                setDialog({ kind: 'reconcile', account: displayAccount, rangeIndex: option.index });
                                                            }}
                                                        >
                                                            {option.label}
                                                        </button>
                                                    ))}
                                                </>
                                            )}
                                        </Menu>
                                    )}

                                    {showRepayment && (
                                        <button type="button" className="folio-btn" onClick={() => void toggleRepayment(displayAccount)}>
                                            <MdiIcon path={isCreditCardRepaymentManuallyPaid(displayAccount) ? mdiUndo : mdiCheckCircleOutline} size={18} />
                                            {isCreditCardRepaymentManuallyPaid(displayAccount) ? 'Undo' : 'Mark as Repaid'}
                                        </button>
                                    )}

                                    {!isGroupAll && (
                                        <button
                                            type="button"
                                            className={cn('folio-btn hover-display')}
                                            onClick={() => void hideSelectedAccount(displayAccount)}
                                        >
                                            <MdiIcon path={displayAccount.hidden ? mdiEyeOutline : mdiEyeOffOutline} size={18} />
                                            {displayAccount.hidden ? 'Show' : 'Hide'}
                                        </button>
                                    )}
                                    {!isGroupAll && (
                                        <button
                                            type="button"
                                            className={cn('folio-btn hover-display')}
                                            onClick={() => setEditor({ category: displayAccount.category, account: displayAccount })}
                                        >
                                            <MdiIcon path={mdiPencilOutline} size={18} /> Edit
                                        </button>
                                    )}

                                    {(singleOrSubSelected || canSplitGroup) && (
                                        <Menu
                                            portal
                                            openOnHover
                                            trigger={({ open, toggle }) => (
                                                <button
                                                    type="button"
                                                    className={cn('folio-btn hover-display')}
                                                    onClick={() => {
                                                        if (!open) {
                                                            toggle();
                                                        }
                                                    }}
                                                >
                                                    <MdiIcon path={mdiDotsHorizontalCircleOutline} size={18} /> More
                                                </button>
                                            )}
                                        >
                                            {(close) => (
                                                <>
                                                    {useLastReconciledTime && singleOrSubSelected && (
                                                        <button
                                                            type="button"
                                                            className="folio-menu__item"
                                                            onClick={() => {
                                                                close();
                                                                askUpdateReconciledTime(displayAccount);
                                                            }}
                                                        >
                                                            <MdiIcon path={mdiReceiptTextCheckOutline} size={18} /> Mark as Reconciled
                                                        </button>
                                                    )}
                                                    {singleOrSubSelected && (
                                                        <button
                                                            type="button"
                                                            className="folio-menu__item"
                                                            onClick={() => {
                                                                close();
                                                                setDialog({ kind: 'move', account: displayAccount });
                                                            }}
                                                        >
                                                            <MdiIcon path={mdiBankTransfer} size={18} /> Move All Transactions
                                                        </button>
                                                    )}
                                                    {singleOrSubSelected && (
                                                        <button
                                                            type="button"
                                                            className="folio-menu__item"
                                                            onClick={() => {
                                                                close();
                                                                setDialog({ kind: 'clear', account: displayAccount });
                                                            }}
                                                        >
                                                            <MdiIcon path={mdiDeleteSweepOutline} size={18} /> Clear All Transactions
                                                        </button>
                                                    )}
                                                    {account.type === SINGLE_ACCOUNT && account.category !== CREDIT_CARD_CATEGORY && (
                                                        <button
                                                            type="button"
                                                            className="folio-menu__item"
                                                            onClick={() => {
                                                                close();
                                                                setDialog({ kind: 'reshape-group', account });
                                                            }}
                                                        >
                                                            <MdiIcon path={mdiFolderPlusOutline} size={18} /> Convert to Group
                                                        </button>
                                                    )}
                                                    {canSplitGroup && (
                                                        <button
                                                            type="button"
                                                            className="folio-menu__item"
                                                            onClick={() => {
                                                                close();
                                                                setDialog({ kind: 'reshape-split', account });
                                                            }}
                                                        >
                                                            <MdiIcon path={mdiCallSplit} size={18} /> Split Group
                                                        </button>
                                                    )}
                                                </>
                                            )}
                                        </Menu>
                                    )}

                                    {!isGroupAll && (
                                        <button
                                            type="button"
                                            className={cn('folio-btn hover-display')}
                                            onClick={() => askDelete(account, selectedSub)}
                                        >
                                            <MdiIcon path={mdiDeleteOutline} size={18} /> Delete
                                        </button>
                                    )}

                                    <span className="folio-account-card__balance ms-auto">
                                        {displayAccount.category === CREDIT_CARD_CATEGORY ? (
                                            <>
                                                <span className="me-3 text-body-medium text-medium-emphasis">Outstanding Balance</span>
                                                {mask(formatMoney(Math.abs(displayBalance), displayAccount.currency))}
                                                {accountAvailableCredit > 0 && (
                                                    <>
                                                        <span className="mx-3 text-body-medium text-medium-emphasis">Available Credit</span>
                                                        {mask(formatMoney(accountAvailableCredit, displayAccount.currency))}
                                                    </>
                                                )}
                                            </>
                                        ) : (
                                            mask(formatMoney(shownBalance, displayAccount.currency))
                                        )}
                                    </span>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </section>

            {editor && (
                <AccountDialog
                    key={editor.account?.id ?? `new-${editor.category}`}
                    initialCategory={editor.category}
                    editingAccount={editor.account}
                    onClose={() => setEditor(null)}
                    onSaved={() => {
                        setEditor(null);
                        void loadAccounts();
                    }}
                />
            )}

            {dialog?.kind === 'reconcile' && (
                <ReconciliationStatementDialog
                    account={dialog.account}
                    initialRangeIndex={dialog.rangeIndex}
                    onClose={() => setDialog(null)}
                />
            )}
            {dialog?.kind === 'move' && (
                <MoveAllTransactionsDialog
                    account={dialog.account}
                    accounts={accounts}
                    onClose={() => setDialog(null)}
                    onMoved={() => {
                        setDialog(null);
                        void loadAccounts();
                    }}
                />
            )}
            {dialog?.kind === 'clear' && (
                <ClearAllTransactionsDialog
                    account={dialog.account}
                    onClose={() => setDialog(null)}
                    onCleared={() => {
                        setDialog(null);
                        void loadAccounts();
                    }}
                />
            )}
            {(dialog?.kind === 'reshape-group' || dialog?.kind === 'reshape-split') && (
                <ReshapeAccountDialog
                    mode={dialog.kind === 'reshape-group' ? 'group' : 'split'}
                    account={dialog.account}
                    accounts={accounts}
                    onClose={() => setDialog(null)}
                    onReshaped={() => {
                        setDialog(null);
                        void loadAccounts();
                    }}
                />
            )}
            {dialog?.kind === 'included-in-total' && (
                <AccountsIncludedInTotalDialog
                    accounts={accounts}
                    onClose={() => setDialog(null)}
                    onSaved={() => {
                        setDialog(null);
                        void loadAccounts();
                    }}
                />
            )}

            <ConfirmDeleteAccountDialog
                request={confirmRequest}
                onCancel={() => {
                    pendingConfirmRef.current = null;
                    setConfirmRequest(null);
                }}
                onConfirm={() => {
                    const action = pendingConfirmRef.current;
                    pendingConfirmRef.current = null;
                    setConfirmRequest(null);
                    if (action) {
                        void action();
                    }
                }}
            />
        </PageLayout>
    );
}
