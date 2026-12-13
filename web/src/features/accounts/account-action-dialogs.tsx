import { useEffect, useState } from 'react';
import moment from 'moment';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { useSettingsStore } from '@/stores/settings';
import { reshapeAccounts } from '@/api/accounts';
import type { AccountInfoResponse } from '@/api/types';
import {
    getReconciliationStatements,
    moveAllTransactionsBetweenAccounts,
    type TransactionReconciliationStatementResponse,
} from '@/api/transactions';
import { clearTransactionsByAccount } from '@/api/settings';
import { centsToString, formatMoney, getDefaultCurrency } from '@/shared/lib/money';
import { useExchangeRateMap } from '@/lib/account-balance-summary';
import { getAccountDisplayBalance, sumAccountDisplayBalances } from '@/lib/account-display-balance';
import { cn } from '@/shared/lib/utils';
import { mdiClose } from '@mdi/js';
import { ConfirmDialog, type ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import '@/styles/legacy/data-pages.scss';

export const RECONCILIATION_DATE_RANGES = [
    'All',
    'Today',
    'Yesterday',
    'Recent 7 days',
    'Recent 30 days',
    'This week',
    'Last week',
    'This month',
    'Last month',
    'This year',
    'Last year',
    'This fiscal year',
    'Last fiscal year',
    'Current billing cycle',
    'Previous billing cycle',
    'Custom date range',
] as const;

export type ReconciliationDateRangeIndex = number;

function billingCycleRange(account: AccountInfoResponse, monthsAgo: number): { startTime: number; endTime: number } {
    const statementDay = Math.min(Math.max(account.creditCardStatementDate ?? 1, 1), 28);
    const start = moment().subtract(monthsAgo, 'months').date(statementDay).startOf('day');

    if (start.isAfter(moment(), 'day')) {
        start.subtract(1, 'month');
    }

    const end = start.clone().add(1, 'month').subtract(1, 'day').endOf('day');
    return { startTime: start.unix(), endTime: end.unix() };
}

export function rangeFor(index: number, account?: AccountInfoResponse, custom?: { start: string; end: string }): { startTime: number; endTime: number } {
    const now = moment();

    switch (index) {
        case 0:
            return { startTime: moment(0).add(1, 'day').unix(), endTime: now.clone().add(1, 'year').unix() };
        case 1:
            return { startTime: now.clone().startOf('day').unix(), endTime: now.clone().endOf('day').unix() };
        case 2: {
            const yesterday = now.clone().subtract(1, 'day');
            return { startTime: yesterday.startOf('day').unix(), endTime: yesterday.endOf('day').unix() };
        }
        case 3:
            return { startTime: now.clone().subtract(6, 'days').startOf('day').unix(), endTime: now.clone().endOf('day').unix() };
        case 4:
            return { startTime: now.clone().subtract(29, 'days').startOf('day').unix(), endTime: now.clone().endOf('day').unix() };
        case 5:
            return { startTime: now.clone().startOf('week').unix(), endTime: now.clone().endOf('week').unix() };
        case 6: {
            const lastWeek = now.clone().subtract(1, 'week');
            return { startTime: lastWeek.startOf('week').unix(), endTime: lastWeek.endOf('week').unix() };
        }
        case 7:
            return { startTime: now.clone().startOf('month').unix(), endTime: now.clone().endOf('month').unix() };
        case 8: {
            const lastMonth = now.clone().subtract(1, 'month');
            return { startTime: lastMonth.startOf('month').unix(), endTime: lastMonth.endOf('month').unix() };
        }
        case 9:
            return { startTime: now.clone().startOf('year').unix(), endTime: now.clone().endOf('year').unix() };
        case 10: {
            const lastYear = now.clone().subtract(1, 'year');
            return { startTime: lastYear.startOf('year').unix(), endTime: lastYear.endOf('year').unix() };
        }
        case 11:
            return { startTime: now.clone().startOf('year').unix(), endTime: now.clone().endOf('year').unix() };
        case 12: {
            const lastYear = now.clone().subtract(1, 'year');
            return { startTime: lastYear.startOf('year').unix(), endTime: lastYear.endOf('year').unix() };
        }
        case 13:
            return account ? billingCycleRange(account, 0) : { startTime: now.clone().startOf('month').unix(), endTime: now.clone().endOf('month').unix() };
        case 14:
            return account ? billingCycleRange(account, 1) : rangeFor(8);
        case 15: {
            const start = moment(custom?.start || now.clone().startOf('month').format('YYYY-MM-DD'), 'YYYY-MM-DD');
            const end = moment(custom?.end || now.format('YYYY-MM-DD'), 'YYYY-MM-DD');
            return {
                startTime: (start.isValid() ? start : now.clone().startOf('month')).startOf('day').unix(),
                endTime: (end.isValid() ? end : now).endOf('day').unix(),
            };
        }
        default:
            return { startTime: now.clone().startOf('month').unix(), endTime: now.clone().endOf('month').unix() };
    }
}

export function reconciliationDateRangeOptions(account: AccountInfoResponse): Array<{ index: number; label: string }> {
    return RECONCILIATION_DATE_RANGES.map((label, index) => ({ index, label })).filter(({ index }) => {
        if (index === 13 || index === 14) {
            return !!account.creditCardStatementDate;
        }
        return true;
    });
}

function DialogShell({
    title,
    onClose,
    children,
    footer,
}: {
    title: string;
    onClose: () => void;
    children: React.ReactNode;
    footer: React.ReactNode;
}) {
    return (
        <div className="folio-dialog-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <div className="folio-dialog data-dialog" role="dialog" aria-modal="true" aria-label={title}>
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">{title}</h2>
                    <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={onClose}>
                        <MdiIcon path={mdiClose} size={22} />
                    </button>
                </div>
                <div className="folio-dialog__body">
                    <div className="folio-dialog__content">{children}</div>
                </div>
                <div className="folio-dialog__footer">{footer}</div>
            </div>
        </div>
    );
}

export function ReconciliationStatementDialog({
    account,
    onClose,
    initialRangeIndex = 7,
}: {
    account: AccountInfoResponse;
    onClose: () => void;
    initialRangeIndex?: number;
}) {
    const [rangeIndex, setRangeIndex] = useState(initialRangeIndex);
    const [customStart, setCustomStart] = useState(moment().startOf('month').format('YYYY-MM-DD'));
    const [customEnd, setCustomEnd] = useState(moment().format('YYYY-MM-DD'));
    const [data, setData] = useState<TransactionReconciliationStatementResponse | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        const { startTime, endTime } = rangeFor(rangeIndex, account, { start: customStart, end: customEnd });

        getReconciliationStatements({ accountId: account.id, startTime, endTime })
            .then((response) => {
                if (!cancelled) {
                    setData(response);
                }
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load statement');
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
    }, [account, rangeIndex, customStart, customEnd]);

    return (
        <DialogShell
            title={`Reconciliation Statement — ${account.name}`}
            onClose={onClose}
            footer={
                <button type="button" className="folio-btn folio-btn--tonal" onClick={onClose}>
                    Close
                </button>
            }
        >
            <div className="mb-4 flex flex-wrap items-center gap-3">
                <span className="text-body-medium">Date Range</span>
                <select className="folio-select" value={rangeIndex} onChange={(event) => setRangeIndex(Number(event.target.value))}>
                    {RECONCILIATION_DATE_RANGES.map((label, index) => (
                        <option key={label} value={index}>
                            {label}
                        </option>
                    ))}
                </select>
                {rangeIndex === 15 && (
                    <div className="flex items-center gap-2">
                        <input type="date" className="folio-input" value={customStart} onChange={(event) => setCustomStart(event.target.value)} />
                        <span className="text-medium-emphasis">–</span>
                        <input type="date" className="folio-input" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} />
                    </div>
                )}
            </div>

            {loading ? (
                <span className="text-body-medium">Loading statement…</span>
            ) : data ? (
                <>
                    <div className="mb-4 flex flex-wrap gap-6">
                        <span>
                            Opening Balance <strong>{formatMoney(data.openingBalance, account.currency)}</strong>
                        </span>
                        <span>
                            Total Inflows <strong className="text-income">{formatMoney(data.totalInflows, account.currency)}</strong>
                        </span>
                        <span>
                            Total Outflows <strong className="text-expense">{formatMoney(data.totalOutflows, account.currency)}</strong>
                        </span>
                        <span>
                            Closing Balance <strong>{formatMoney(data.closingBalance, account.currency)}</strong>
                        </span>
                    </div>
                    <table className="folio-table w-full text-body-medium">
                        <thead>
                            <tr>
                                <th className="text-start">Time</th>
                                <th className="text-start">Description</th>
                                <th className="text-end">Amount</th>
                                <th className="text-end">Closing Balance</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.transactions.map((transaction) => (
                                <tr key={transaction.id}>
                                    <td>{moment.unix(transaction.time).format('YYYY-MM-DD HH:mm')}</td>
                                    <td>{transaction.comment || '—'}</td>
                                    <td className="text-end">{formatMoney(transaction.sourceAmount, account.currency)}</td>
                                    <td className="text-end">{formatMoney(transaction.accountClosingBalance, account.currency)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {data.transactions.length === 0 && <p className="text-body-medium">No transactions in this period.</p>}
                </>
            ) : null}
        </DialogShell>
    );
}

export function MoveAllTransactionsDialog({
    account,
    accounts,
    onClose,
    onMoved,
}: {
    account: AccountInfoResponse;
    accounts: AccountInfoResponse[];
    onClose: () => void;
    onMoved: () => void;
}) {
    const candidates = accounts.filter((candidate) => candidate.id !== account.id && !candidate.hidden);
    const [targetId, setTargetId] = useState(candidates[0]?.id ?? '');
    const [submitting, setSubmitting] = useState(false);

    function submit(): void {
        if (!targetId) {
            return;
        }
        setSubmitting(true);
        moveAllTransactionsBetweenAccounts({ fromAccountId: account.id, toAccountId: targetId })
            .then(() => {
                showSnackbarMessage('All transactions in this account have been moved');
                onMoved();
            })
            .catch((error: unknown) => {
                showSnackbarMessage(error instanceof Error ? error.message : 'Failed to move transactions');
            })
            .finally(() => setSubmitting(false));
    }

    return (
        <DialogShell
            title={`Move All Transactions — ${account.name}`}
            onClose={onClose}
            footer={
                <>
                    <button type="button" className="folio-btn folio-btn--primary" disabled={!targetId || submitting} onClick={submit}>
                        {submitting ? 'Moving…' : 'Move'}
                    </button>
                    <button type="button" className="folio-btn folio-btn--tonal" onClick={onClose}>
                        Cancel
                    </button>
                </>
            }
        >
            <div className="folio-dialog__fields">
                <div className="folio-dialog__field folio-dialog__field--full">
                    <span className="folio-dialog__field-label">Target Account</span>
                    <select className="folio-select" value={targetId} onChange={(event) => setTargetId(event.target.value)}>
                        {candidates.map((candidate) => (
                            <option key={candidate.id} value={candidate.id}>
                                {candidate.name} ({candidate.currency})
                            </option>
                        ))}
                    </select>
                    {candidates.length === 0 && <p className="text-body-medium">No other account is available.</p>}
                </div>
            </div>
        </DialogShell>
    );
}

export function ClearAllTransactionsDialog({
    account,
    onClose,
    onCleared,
}: {
    account: AccountInfoResponse;
    onClose: () => void;
    onCleared: () => void;
}) {
    const [password, setPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);

    function submit(): void {
        setSubmitting(true);
        clearTransactionsByAccount({ accountId: account.id, password })
            .then(() => {
                showSnackbarMessage('All transactions in this account have been cleared');
                onCleared();
            })
            .catch((error: unknown) => {
                showSnackbarMessage(error instanceof Error ? error.message : 'Failed to clear transactions');
            })
            .finally(() => setSubmitting(false));
    }

    return (
        <DialogShell
            title={`Clear All Transactions — ${account.name}`}
            onClose={onClose}
            footer={
                <>
                    <button type="button" className="folio-btn folio-btn--primary" disabled={submitting} onClick={submit}>
                        {submitting ? 'Clearing…' : 'Clear'}
                    </button>
                    <button type="button" className="folio-btn folio-btn--tonal" onClick={onClose}>
                        Cancel
                    </button>
                </>
            }
        >
            <p className="mb-3 text-body-medium">This removes every transaction of this account. Enter your password to confirm.</p>
            <label className="folio-field">
                <input type="password" value={password} placeholder="Password" onChange={(event) => setPassword(event.target.value)} />
            </label>
        </DialogShell>
    );
}

export function ReshapeAccountDialog({
    mode,
    account,
    accounts,
    onClose,
    onReshaped,
}: {
    mode: 'group' | 'split';
    account: AccountInfoResponse;
    accounts: AccountInfoResponse[];
    onClose: () => void;
    onReshaped: () => void;
}) {
    const candidates = accounts.filter((candidate) => candidate.id !== account.id && candidate.parentId === '0');
    const rateMap = useExchangeRateMap();
    const defaultCurrency = getDefaultCurrency();
    const [name, setName] = useState(mode === 'group' ? account.name : '');
    const [selected, setSelected] = useState<string[]>([]);
    const [submitting, setSubmitting] = useState(false);

    const candidateBalances = candidates.map((candidate) => ({
        candidate,
        balance: getAccountDisplayBalance(candidate, rateMap, defaultCurrency),
    }));

    function toggle(id: string): void {
        setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
    }

    function submit(): void {
        setSubmitting(true);
        const request =
            mode === 'group'
                ? { operation: 1, accountIds: [account.id, ...selected], name: name.trim() }
                : { operation: 2, parentAccountId: account.id, subAccountIds: selected, name: name.trim() };

        reshapeAccounts(request)
            .then(() => {
                showSnackbarMessage(mode === 'group' ? 'Account group has been created' : 'Account has been split');
                onReshaped();
            })
            .catch((error: unknown) => {
                showSnackbarMessage(error instanceof Error ? error.message : 'Failed to reshape account');
            })
            .finally(() => setSubmitting(false));
    }

    return (
        <DialogShell
            title={mode === 'group' ? 'Group Accounts' : 'Split Account'}
            onClose={onClose}
            footer={
                <>
                    <button
                        type="button"
                        className="folio-btn folio-btn--primary"
                        disabled={submitting || (mode === 'split' && selected.length < 1)}
                        onClick={submit}
                    >
                        {submitting ? 'Saving…' : 'Save'}
                    </button>
                    <button type="button" className="folio-btn folio-btn--tonal" onClick={onClose}>
                        Cancel
                    </button>
                </>
            }
        >
            <div className="folio-dialog__fields">
                {mode === 'group' && (
                    <div className="folio-dialog__field folio-dialog__field--full">
                        <span className="folio-dialog__field-label">Group Name</span>
                        <label className="folio-field">
                            <input type="text" value={name} onChange={(event) => setName(event.target.value)} />
                        </label>
                    </div>
                )}
                <div className="folio-dialog__field folio-dialog__field--full">
                    <span className="folio-dialog__field-label">{mode === 'group' ? 'Accounts to Group' : 'Sub-accounts to Split Into'}</span>
                    <div className="flex flex-col gap-2">
                        {candidateBalances.map(({ candidate, balance }) => (
                            <label key={candidate.id} className="flex items-center gap-2 text-body-medium">
                                <input
                                    type="checkbox"
                                    checked={selected.includes(candidate.id)}
                                    onChange={() => toggle(candidate.id)}
                                />
                                {candidate.name} ({balance?.currency ?? candidate.currency}) — {formatMoney(balance?.amountCents ?? 0, balance?.currency ?? candidate.currency)}
                            </label>
                        ))}
                        {candidateBalances.length === 0 && <span className="text-body-medium">No available accounts.</span>}
                    </div>
                </div>
            </div>
        </DialogShell>
    );
}

export function AccountsIncludedInTotalDialog({
    accounts,
    onClose,
    onSaved,
}: {
    accounts: AccountInfoResponse[];
    onClose: () => void;
    onSaved: () => void;
}) {
    const excluded = useSettingsStore((state) => state.excludedAccountIdsInTotal);
    const setExcluded = useSettingsStore((state) => state.setExcludedAccountIdsInTotal);
    const rateMap = useExchangeRateMap();
    const defaultCurrency = getDefaultCurrency();
    const [selected, setSelected] = useState<string[]>(() =>
        accounts.filter((account) => !excluded.includes(account.id)).map((account) => account.id),
    );
    const accountBalances = accounts.map((account) => ({
        account,
        balance: getAccountDisplayBalance(account, rateMap, defaultCurrency),
    }));
    const includedTotal = sumAccountDisplayBalances(
        accountBalances.filter((item) => selected.includes(item.account.id)).map((item) => item.account),
        rateMap,
        defaultCurrency,
    ).amountCents;

    function toggle(id: string): void {
        setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
    }

    function save(): void {
        setExcluded(accounts.filter((account) => !selected.includes(account.id)).map((account) => account.id));
        showSnackbarMessage('Accounts included in total have been updated');
        onSaved();
    }

    return (
        <DialogShell
            title="Set Accounts Included in Total"
            onClose={onClose}
            footer={
                <>
                    <button type="button" className="folio-btn folio-btn--primary" onClick={save}>
                        Save
                    </button>
                    <button type="button" className="folio-btn folio-btn--tonal" onClick={onClose}>
                        Cancel
                    </button>
                </>
            }
        >
            <p className="mb-3 text-body-medium">Selected balance: {formatMoney(includedTotal)}</p>
            <div className="flex flex-col gap-2">
                {accountBalances.map(({ account, balance }) => (
                    <label key={account.id} className="flex items-center gap-2 text-body-medium">
                        <input type="checkbox" checked={selected.includes(account.id)} onChange={() => toggle(account.id)} />
                        {account.name} ({balance?.currency ?? account.currency}) — {formatMoney(balance?.amountCents ?? 0, balance?.currency ?? account.currency)}
                    </label>
                ))}
            </div>
        </DialogShell>
    );
}

export function ConfirmDeleteAccountDialog({
    request,
    onConfirm,
    onCancel,
}: {
    request: ConfirmDialogRequest | null;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    return <ConfirmDialog request={request} onConfirm={onConfirm} onCancel={onCancel} />;
}

export function RepaymentConfirmation({
    account,
    paid,
    onCancel,
    onConfirm,
}: {
    account: AccountInfoResponse;
    paid: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}) {
    return (
        <ConfirmDialog
            request={{
                title: paid ? 'Undo Repayment' : 'Mark as Repaid',
                message: paid
                    ? `Undo the manual repayment mark for "${account.name}"?`
                    : `Mark the current credit card bill of "${account.name}" as repaid?`,
                confirmLabel: paid ? 'Undo' : 'Mark as Repaid',
            }}
            onConfirm={onConfirm}
            onCancel={onCancel}
        />
    );
}

export function balanceDescription(account: AccountInfoResponse): string {
    return `${account.name}: ${centsToString(account.balance)} ${account.currency}`;
}

export function accountRowClass(active: boolean): string {
    return cn('flex cursor-pointer items-center gap-2', active && 'text-primary');
}
