import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import {
    deleteAccount,
    hideAccount,
    listAccounts,
    markCreditCardRepaymentPaid,
    unmarkCreditCardRepaymentPaid,
    updateAccountLastReconciledTime,
} from '@/api/accounts';
import type { AccountInfoResponse } from '@/api/types';
import { ItemIcon } from '@/components/base/item-icon';
import { formatMoney } from '@/shared/lib/money';
import { useSettingsStore } from '@/stores/settings';
import { useAuthStore } from '@/stores/auth';
import { calculateAccountSummaryTotals, useExchangeRateMap } from '@/lib/account-balance-summary';
import { getAccountDisplayBalance, sumAccountDisplayBalances } from '@/lib/account-display-balance';
import { useAppPreferences } from '@/lib/app-preferences';
import { ACCOUNT_CATEGORIES, categoryIdForBackendCategory } from '@/features/accounts/account-categories';
import { ConfirmDeleteAccountDialog } from '@/features/accounts/account-action-dialogs';
import { MobileListGroup } from '@/features/mobile/mobile-ui';
import { MobileNavbarPortal } from '@/features/mobile/mobile-navbar-portal';
import {
    mdiCheck,
    mdiDotsVertical,
    mdiEyeOffOutline,
    mdiEyeOutline,
    mdiInvoiceListOutline,
    mdiPencilOutline,
    mdiPlus,
    mdiReceiptTextCheckOutline,
    mdiShapeOutline,
    mdiSwapHorizontal,
    mdiTrashCanOutline,
    mdiUndo,
} from '@mdi/js';

const CREDIT_CARD_CATEGORY = 3;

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

type ConfirmState = { request: { title: string; message: string; confirmLabel: string } | null; action: (() => Promise<void>) | null };

export function MobileAccountsPage() {
    const navigate = useNavigate();
    const excluded = useSettingsStore((state) => state.excludedAccountIdsInTotal);
    const useLastReconciledTime = useAuthStore((state) => state.user?.useLastReconciledTime ?? false);
    const [preferences, updatePreferences] = useAppPreferences();
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [showHidden, setShowHidden] = useState(false);
    const [loading, setLoading] = useState(true);
    const [confirmState, setConfirmState] = useState<ConfirmState>({ request: null, action: null });

    const showBalance = preferences.showAccountBalance;

    const loadAccounts = useCallback(async () => {
        setLoading(true);
        try {
            setAccounts(await listAccounts({ visibleOnly: !showHidden }));
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load accounts');
        } finally {
            setLoading(false);
        }
    }, [showHidden]);

    useEffect(() => {
        void loadAccounts();
    }, [loadAccounts]);

    const rateMap = useExchangeRateMap();
    const defaultCurrency = useAuthStore((state) => state.user?.defaultCurrency ?? 'USD');
    const summary = calculateAccountSummaryTotals(accounts, rateMap, defaultCurrency, new Set(excluded));
    const totalAssets = summary.totalAssets;
    const totalLiabilities = summary.totalLiabilities;
    const mask = (value: string) => (showBalance ? value : '••••••');

    const groups = useMemo(() => ACCOUNT_CATEGORIES.map((category) => ({
        category,
        accounts: accounts.filter((account) => categoryIdForBackendCategory(account.category) === category.id),
    })).filter((group) => group.accounts.length > 0), [accounts]);

    function toggleShowBalance(): void {
        updatePreferences({ showAccountBalance: !showBalance });
    }

    function askConfirm(title: string, message: string, confirmLabel: string, action: () => Promise<void>): void {
        setConfirmState({ request: { title, message, confirmLabel }, action });
    }

    async function toggleHidden(account: AccountInfoResponse): Promise<void> {
        try {
            await hideAccount({ id: account.id, hidden: !account.hidden });
            showSnackbarMessage(account.hidden ? 'Account has been shown' : 'Account has been hidden');
            await loadAccounts();
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to update account visibility');
        }
    }

    async function toggleRepayment(account: AccountInfoResponse): Promise<void> {
        try {
            const status = account.creditCardRepaymentStatus;
            const paid = !!status?.paid && status.source === 2;
            await (paid
                ? unmarkCreditCardRepaymentPaid({ id: account.id, scheduledDate: status?.scheduledDate })
                : markCreditCardRepaymentPaid({ id: account.id, scheduledDate: status?.scheduledDate }));
            showSnackbarMessage(paid ? 'Credit card repayment mark has been undone' : 'Credit card bill has been marked as repaid');
            await loadAccounts();
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to update repayment status');
        }
    }

    async function markReconciled(account: AccountInfoResponse): Promise<void> {
        try {
            await updateAccountLastReconciledTime({ id: account.id, lastReconciledTime: Math.floor(Date.now() / 1000) });
            showSnackbarMessage('Last reconciled time has been updated');
            await loadAccounts();
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to update last reconciled time');
        }
    }

    async function confirmDelete(account: AccountInfoResponse): Promise<void> {
        try {
            await deleteAccount(account.id);
            showSnackbarMessage('Account has been deleted');
            await loadAccounts();
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to delete account');
        }
    }

    return (
        <div className="mobile-accounts">
            <MobileNavbarPortal>
                <button
                    type="button"
                    className="mobile-icon-button"
                    aria-label={showBalance ? 'Hide balances' : 'Show balances'}
                    onClick={toggleShowBalance}
                >
                    <MdiIcon path={showBalance ? mdiEyeOffOutline : mdiEyeOutline} size={21} />
                </button>
                <Menu
                    portal
                    align="end"
                    panelClassName="mobile-action-panel"
                    trigger={({ toggle }) => (
                        <button type="button" className="mobile-icon-button" aria-label="More" onClick={toggle}>
                            <MdiIcon path={mdiDotsVertical} size={21} />
                        </button>
                    )}
                >
                    {(close) => (
                        <button type="button" className="folio-menu__item" onClick={() => { setShowHidden((value) => !value); close(); }}>
                            <MdiIcon path={showHidden ? mdiEyeOffOutline : mdiEyeOutline} size={18} />
                            {showHidden ? 'Hide Hidden Accounts' : 'Show Hidden Accounts'}
                        </button>
                    )}
                </Menu>
                <button
                    type="button"
                    className="mobile-icon-button mobile-icon-button--primary"
                    aria-label="Add account"
                    onClick={() => navigate(`/account/add?category=${groups[0]?.category.backendCategory ?? 1}`)}
                >
                    <MdiIcon path={mdiPlus} size={21} />
                </button>
            </MobileNavbarPortal>

            <div className="mobile-page-header">
                <div className="mobile-account-summary">
                    <div>
                        <span>Net Assets</span>
                        <strong className="text-primary">{mask(formatMoney(totalAssets - totalLiabilities))}</strong>
                    </div>
                    <div>
                        <span>Assets</span>
                        <strong>{mask(formatMoney(totalAssets))}</strong>
                    </div>
                    <button type="button" onClick={() => navigate('/account/liabilities')}>
                        <span>Liabilities</span>
                        <strong className="text-expense">{mask(formatMoney(totalLiabilities))}</strong>
                    </button>
                </div>
            </div>

            <div className="mobile-page-content">
                {loading && <div className="mobile-empty">Loading accounts…</div>}
                {!loading && groups.length === 0 && <div className="mobile-empty">No available account</div>}

                {!loading && groups.map(({ category, accounts: groupAccounts }) => {
                    const display = sumAccountDisplayBalances(groupAccounts, rateMap, defaultCurrency).amountCents;
                    return (
                        <MobileListGroup
                            key={category.id}
                            title={
                                <span className="mobile-group-title">
                                    <span>{category.name}</span>
                                    <span className="mobile-group-title__amount">{mask(formatMoney(display))}</span>
                                </span>
                            }
                        >
                            {groupAccounts.map((account) => {
                                const displayBalance = getAccountDisplayBalance(account, rateMap, defaultCurrency);
                                const value = displayBalance?.amountCents ?? 0;
                                const displayCurrency = displayBalance?.currency ?? account.currency;
                                const isRepaid = account.creditCardRepaymentStatus?.paid;
                                const isManualPaid = isCreditCardRepaymentManuallyPaid(account);
                                const showRepayment =
                                    (canMarkCreditCardRepayment(account) && !isRepaid) || isManualPaid;
                                return (
                                    <div key={account.id} className="mobile-account-row">
                                        <button
                                            type="button"
                                            className="mobile-account-row__main"
                                            onClick={() => navigate(`/transaction/list?accountIds=${account.id}`)}
                                        >
                                            <span className="mobile-account-row__icon">
                                                <ItemIcon type="account" iconType={account.iconType} iconId={account.icon} color={account.color} size={26} />
                                            </span>
                                            <span className="mobile-account-row__text">
                                                <span>{account.name}</span>
                                                {account.comment && <small>{account.comment}</small>}
                                                {isRepaid && <small className="mobile-account-row__repaid">Repaid</small>}
                                            </span>
                                            <span className="mobile-account-row__balance">{mask(formatMoney(value, displayCurrency))}</span>
                                        </button>
                                        <button
                                            type="button"
                                            className="mobile-account-row__action"
                                            aria-label={`Edit ${account.name}`}
                                            onClick={() => navigate(`/account/edit?id=${encodeURIComponent(account.id)}&category=${account.category}`)}
                                        >
                                            <MdiIcon path={mdiPencilOutline} size={18} />
                                        </button>
                                        <Menu
                                            portal
                                            align="end"
                                            panelClassName="mobile-action-panel"
                                            trigger={({ toggle }) => (
                                                <button type="button" className="mobile-account-row__action" aria-label={`More actions for ${account.name}`} onClick={toggle}>
                                                    <MdiIcon path={mdiDotsVertical} size={18} />
                                                </button>
                                            )}
                                        >
                                            {(close) => (
                                                <>
                                                    {account.type === 1 && (
                                                        <button type="button" className="folio-menu__item" onClick={() => { navigate(`/account/reconciliation_statements?id=${encodeURIComponent(account.id)}`); close(); }}>
                                                            <MdiIcon path={mdiInvoiceListOutline} size={18} /> Reconciliation Statement
                                                        </button>
                                                    )}
                                                    {showRepayment && (
                                                        <button type="button" className="folio-menu__item" onClick={() => { void toggleRepayment(account); close(); }}>
                                                            <MdiIcon path={isManualPaid ? mdiUndo : mdiCheck} size={18} /> {isManualPaid ? 'Undo Repayment' : 'Mark as Repaid'}
                                                        </button>
                                                    )}
                                                    {useLastReconciledTime && (
                                                        <button
                                                            type="button"
                                                            className="folio-menu__item"
                                                            onClick={() => {
                                                                close();
                                                                askConfirm(
                                                                    'Mark as Reconciled',
                                                                    `Update the last reconciled time of "${account.name}" to now?`,
                                                                    'Update',
                                                                    async () => markReconciled(account),
                                                                );
                                                            }}
                                                        >
                                                            <MdiIcon path={mdiReceiptTextCheckOutline} size={18} /> Mark as Reconciled
                                                        </button>
                                                    )}
                                                    <button type="button" className="folio-menu__item" onClick={() => { navigate(`/account/move_all_transactions?id=${encodeURIComponent(account.id)}`); close(); }}>
                                                        <MdiIcon path={mdiSwapHorizontal} size={18} /> Move All Transactions
                                                    </button>
                                                    {account.type === 1 && account.category !== CREDIT_CARD_CATEGORY && (
                                                        <button type="button" className="folio-menu__item" onClick={() => { navigate(`/account/reshape?id=${encodeURIComponent(account.id)}&mode=group`); close(); }}>
                                                            <MdiIcon path={mdiShapeOutline} size={18} /> Convert to Group
                                                        </button>
                                                    )}
                                                    {account.type === 2 && account.category !== CREDIT_CARD_CATEGORY && (account.subAccounts?.length ?? 0) >= 2 && (
                                                        <button type="button" className="folio-menu__item" onClick={() => { navigate(`/account/reshape?id=${encodeURIComponent(account.id)}&mode=split`); close(); }}>
                                                            <MdiIcon path={mdiShapeOutline} size={18} /> Split Group
                                                        </button>
                                                    )}
                                                    <button type="button" className="folio-menu__item" onClick={() => { void toggleHidden(account); close(); }}>
                                                        <MdiIcon path={account.hidden ? mdiEyeOutline : mdiEyeOffOutline} size={18} /> {account.hidden ? 'Show Account' : 'Hide Account'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="folio-menu__item folio-menu__item--danger"
                                                        onClick={() => {
                                                            close();
                                                            askConfirm(
                                                                'Delete Account',
                                                                `Delete "${account.name}"?`,
                                                                'Delete',
                                                                async () => confirmDelete(account),
                                                            );
                                                        }}
                                                    >
                                                        <MdiIcon path={mdiTrashCanOutline} size={18} /> Delete Account
                                                    </button>
                                                </>
                                            )}
                                        </Menu>
                                    </div>
                                );
                            })}
                        </MobileListGroup>
                    );
                })}
            </div>

            <ConfirmDeleteAccountDialog
                request={confirmState.request}
                onCancel={() => setConfirmState({ request: null, action: null })}
                onConfirm={() => {
                    const action = confirmState.action;
                    setConfirmState({ request: null, action: null });
                    if (action) {
                        void action();
                    }
                }}
            />
        </div>
    );
}
