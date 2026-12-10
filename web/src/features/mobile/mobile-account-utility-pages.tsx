import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import moment from 'moment';
import { Decimal } from 'decimal.js';
import { MdiIcon } from '@/app/mdi-icon';
import { getAccount, listAccounts, reshapeAccounts, updateAccountLastReconciledTime } from '@/api/accounts';
import {
    getReconciliationStatements,
    moveAllTransactionsBetweenAccounts,
    type TransactionReconciliationStatementResponse,
} from '@/api/transactions';
import type { AccountInfoResponse } from '@/api/types';
import { rangeFor, reconciliationDateRangeOptions } from '@/features/accounts/account-action-dialogs';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { formatMoney } from '@/shared/lib/money';
import { MobileIconBadge, MobileListGroup, MobileRow, MobileSegmented, MobileSkeletonList } from '@/features/mobile/mobile-ui';
import { mdiCheck } from '@mdi/js';

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="mobile-form-field">
            <span>{label}</span>
            {children}
        </label>
    );
}

function ActionBar({ onSave, saving, label = 'Save' }: { onSave: () => void; saving: boolean; label?: string }) {
    return (
        <div className="mobile-detail-actions">
            <button type="button" disabled={saving} onClick={onSave}>
                <MdiIcon path={mdiCheck} size={22} />
                <span>{saving ? 'Saving…' : label}</span>
            </button>
        </div>
    );
}

function errorText(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

function useAccountFromQuery(): [AccountInfoResponse | null, boolean] {
    const [searchParams] = useSearchParams();
    const accountId = searchParams.get('id') ?? '';
    const [account, setAccount] = useState<AccountInfoResponse | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        if (!accountId) { setLoading(false); return; }
        void getAccount(accountId)
            .then((result) => { if (active) { setAccount(result); } })
            .catch(() => {
                if (active) {
                    void listAccounts({ visibleOnly: false }).then((accounts) => {
                        if (active) { setAccount(accounts.find((item) => item.id === accountId) ?? null); }
                    }).catch(() => undefined);
                }
            })
            .finally(() => { if (active) { setLoading(false); } });
        return () => { active = false; };
    }, [accountId]);

    return [account, loading];
}

export function MobileReconciliationPage() {
    const [account, loadingAccount] = useAccountFromQuery();
    const [rangeIndex, setRangeIndex] = useState(7);
    const [customStart, setCustomStart] = useState(moment().startOf('month').format('YYYY-MM-DD'));
    const [customEnd, setCustomEnd] = useState(moment().format('YYYY-MM-DD'));
    const [data, setData] = useState<TransactionReconciliationStatementResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [queryStarted, setQueryStarted] = useState(false);

    useEffect(() => {
        if (!account || !queryStarted) { return; }
        let active = true;
        setLoading(true);
        const { startTime, endTime } = rangeFor(rangeIndex, account, { start: customStart, end: customEnd });
        void getReconciliationStatements({ accountId: account.id, startTime, endTime })
            .then((result) => { if (active) { setData(result); } })
            .catch((error: unknown) => {
                if (active) { showSnackbarMessage(errorText(error, 'Failed to load statement')); }
            })
            .finally(() => { if (active) { setLoading(false); } });
        return () => { active = false; };
    }, [account, rangeIndex, customStart, customEnd, queryStarted]);

    if (loadingAccount || !account) {
        return <div className="mobile-page-content"><MobileSkeletonList rows={6} /></div>;
    }

    const options = reconciliationDateRangeOptions(account);
    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Date Range">
                <Field label="Period">
                    <select value={rangeIndex} onChange={(event) => setRangeIndex(Number(event.target.value))}>
                        {options.map((option) => <option key={option.index} value={option.index}>{option.label}</option>)}
                        <option value={15}>Custom</option>
                    </select>
                </Field>
                {rangeIndex === 15 && (
                    <>
                        <Field label="Start"><input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} /></Field>
                        <Field label="End"><input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} /></Field>
                    </>
                )}
            </MobileListGroup>
            <ActionBar onSave={() => setQueryStarted(true)} saving={loading} label="Continue" />
            {queryStarted && data && (
                <>
                    <MobileListGroup title="Summary">
                        <MobileRow title="Total Transactions" after={String(data.transactions.length)} chevron={false} />
                        <MobileRow title="Total Inflows" after={formatMoney(data.totalInflows, account.currency)} chevron={false} />
                        <MobileRow title="Total Outflows" after={formatMoney(data.totalOutflows, account.currency)} chevron={false} />
                        <MobileRow title="Net Cash Flow" after={formatMoney(new Decimal(data.totalInflows).minus(data.totalOutflows).toString(), account.currency)} chevron={false} />
                        <MobileRow title="Opening Balance" after={formatMoney(data.openingBalance, account.currency)} chevron={false} />
                        <MobileRow title="Closing Balance" after={formatMoney(data.closingBalance, account.currency)} chevron={false} />
                    </MobileListGroup>
                    <MobileListGroup title="Transactions">
                        {data.transactions.length === 0 && <div className="mobile-empty">No transactions in this period.</div>}
                        {data.transactions.map((transaction) => (
                            <MobileRow
                                key={transaction.id}
                                title={transaction.comment || '—'}
                                subtitle={moment.unix(transaction.time).format('YYYY-MM-DD HH:mm')}
                                after={formatMoney(transaction.sourceAmount, account.currency)}
                                chevron={false}
                            />
                        ))}
                    </MobileListGroup>
                    <div className="mobile-detail-actions">
                        <button
                            type="button"
                            onClick={() => {
                                void updateAccountLastReconciledTime({ id: account.id, lastReconciledTime: Math.floor(Date.now() / 1000) })
                                    .then(() => showSnackbarMessage('Last reconciled time has been updated'))
                                    .catch((error: unknown) => showSnackbarMessage(errorText(error, 'Failed to update')));
                            }}
                        >
                            <MdiIcon path={mdiCheck} size={20} />
                            <span>Reconciled</span>
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}

export function MobileMoveAllTransactionsPage() {
    const navigate = useNavigate();
    const [account, loadingAccount] = useAccountFromQuery();
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [targetId, setTargetId] = useState('');
    const [confirmName, setConfirmName] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        void listAccounts({ visibleOnly: false })
            .then((result) => {
                setAccounts(result);
                setTargetId((current) => {
                    const firstValid = result.find((item) => item.id !== account?.id && !item.hidden)?.id ?? '';
                    return current && current !== account?.id ? current : firstValid;
                });
            })
            .catch(() => undefined);
    }, [account?.id]);

    const target = useMemo(() => accounts.find((item) => item.id === targetId), [accounts, targetId]);
    const valid = !!account && !!target && target.id !== account.id && confirmName.trim() === target.name;

    if (loadingAccount || !account) {
        return <div className="mobile-page-content"><MobileSkeletonList rows={4} /></div>;
    }

    function submit(): void {
        if (!valid) { return; }
        setSaving(true);
        void moveAllTransactionsBetweenAccounts({ fromAccountId: account!.id, toAccountId: targetId })
            .then(() => {
                showSnackbarMessage('All transactions in this account have been moved');
                navigate('/account/list');
            })
            .catch((error: unknown) => showSnackbarMessage(errorText(error, 'Failed to move transactions')))
            .finally(() => setSaving(false));
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Move All Transactions">
                <div className="mobile-card-note">
                    Move every transaction from <strong>{account.name}</strong> to another account. This cannot be undone.
                </div>
                <Field label="Target Account">
                    <select value={targetId} onChange={(event) => { setTargetId(event.target.value); setConfirmName(''); }}>
                        {accounts.filter((item) => item.id !== account.id).map((item) => (
                            <option key={item.id} value={item.id}>{item.name}</option>
                        ))}
                    </select>
                </Field>
                <Field label="Confirm Target Account Name">
                    <input value={confirmName} onChange={(event) => setConfirmName(event.target.value)} placeholder={target?.name ?? ''} />
                </Field>
            </MobileListGroup>
            <ActionBar onSave={submit} saving={saving} label="Confirm" />
        </div>
    );
}

export function MobileAccountReshapePage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const mode = searchParams.get('mode') === 'split' ? 'split' : 'group';
    const [account, loadingAccount] = useAccountFromQuery();
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [name, setName] = useState('');
    const [selected, setSelected] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        void listAccounts({ visibleOnly: false })
            .then((result) => {
                setAccounts(result);
                if (account) { setName(mode === 'group' ? account.name : ''); }
            })
            .catch(() => undefined);
    }, [account, mode]);

    const candidates = useMemo(() => {
        if (!account) { return []; }
        if (mode === 'group') {
            return accounts.filter((item) => item.id !== account.id && item.parentId === '0' && !item.hidden);
        }
        return account.subAccounts ?? [];
    }, [account, accounts, mode]);

    if (loadingAccount || !account) {
        return <div className="mobile-page-content"><MobileSkeletonList rows={4} /></div>;
    }

    function toggle(id: string): void {
        setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
    }

    function submit(): void {
        if (!name.trim() || (mode === 'split' && selected.length === 0)) { return; }
        setSaving(true);
        const request = mode === 'group'
            ? { operation: 1, accountIds: [account!.id, ...selected], name: name.trim() }
            : { operation: 2, parentAccountId: account!.id, subAccountIds: selected, name: name.trim() };
        void reshapeAccounts(request)
            .then(() => {
                showSnackbarMessage(mode === 'group' ? 'Account group has been created' : 'Account has been split');
                navigate('/account/list');
            })
            .catch((error: unknown) => showSnackbarMessage(errorText(error, 'Failed to reshape account')))
            .finally(() => setSaving(false));
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title={mode === 'group' ? 'Convert to Group' : 'Split Group'}>
                <div className="mobile-card-note">Choose the accounts to include, then confirm with a group name.</div>
                <Field label="Group Name"><input value={name} onChange={(event) => setName(event.target.value)} /></Field>
            </MobileListGroup>
            <MobileListGroup title={mode === 'group' ? 'Select Accounts to Include' : 'Select Sub-accounts to Include'}>
                {candidates.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className="mobile-row"
                        onClick={() => toggle(item.id)}
                    >
                        <MobileIconBadge color={item.color}><MdiIcon path={mdiCheck} size={15} /></MobileIconBadge>
                        <span className="mobile-row__text"><span className="mobile-row__title">{item.name}</span></span>
                        {selected.includes(item.id) && <MdiIcon path={mdiCheck} size={18} className="mobile-row__check" />}
                    </button>
                ))}
                {candidates.length === 0 && <div className="mobile-empty">No available accounts.</div>}
            </MobileListGroup>
            <ActionBar onSave={submit} saving={saving} label="Confirm" />
        </div>
    );
}

export function MobileAccountUtilityMode({ value, onChange }: { value: 'group' | 'split'; onChange: (value: 'group' | 'split') => void }) {
    return (
        <MobileSegmented
            options={[{ value: 'group', label: 'Group' }, { value: 'split', label: 'Split' }]}
            value={value}
            onChange={onChange}
        />
    );
}
