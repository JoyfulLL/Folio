import { useMemo, useState } from 'react';
import { mdiCreditCardOutline } from '@mdi/js';
import { ItemIcon } from '@/components/base/item-icon';
import type { AccountInfoResponse } from '@/api/types';
import { ReconciliationStatementDialog } from '@/features/accounts/account-action-dialogs';
import { useAccountList, useUnreconciledCounts } from '../overview-data';
import { WidgetCard } from './widget-card';

interface AccountUnreconciledWidgetProps {
    title?: string;
    settings: Record<string, unknown>;
}

function asStringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function AccountUnreconciledWidget({ title, settings }: AccountUnreconciledWidgetProps) {
    const { data: accounts, loading: accountsLoading, error: accountsError } = useAccountList();
    const { data: counts, loading: countsLoading, error: countsError, reload } = useUnreconciledCounts();
    const [selectedAccount, setSelectedAccount] = useState<AccountInfoResponse | null>(null);
    const accountIds = asStringArray(settings['accountIds']);
    const itemCount = typeof settings['itemCount'] === 'number' ? settings['itemCount'] : 4;
    const sortBy = typeof settings['sortBy'] === 'string' ? settings['sortBy'] : 'displayOrder';

    const items = useMemo(() => {
        const entries = Object.entries(counts ?? {})
            .filter(([id, count]) => count > 0 && (!accountIds.length || accountIds.includes(id)))
            .map(([id, count]) => ({ account: accounts?.find((account) => account.id === id), count }))
            .filter((item): item is { account: AccountInfoResponse; count: number } => !!item.account);

        return sortBy === 'transactionCount'
            ? entries.sort((first, second) => second.count - first.count).slice(0, itemCount)
            : entries.sort((first, second) => first.account.displayOrder - second.account.displayOrder).slice(0, itemCount);
    }, [accounts, counts, accountIds, itemCount, sortBy]);

    const loading = accountsLoading || countsLoading;
    const error = accountsError ?? countsError;

    return (
        <WidgetCard
            title={title || 'Account Unreconciled Transactions'}
            icon={mdiCreditCardOutline}
            className="overview-widget--list overview-widget--accounts"
            bodyClassName="overview-widget__list-body"
        >
            {!loading && !!error && items.length === 0 ? (
                <div className="overview-widget__empty"><span>{error}</span></div>
            ) : items.length === 0 ? (
                <div className="overview-widget__empty"><span>{loading ? 'Loading…' : 'No data'}</span></div>
            ) : (
                <div className="overview-list">
                    {items.map(({ account, count }) => (
                        <button
                            key={account.id}
                            type="button"
                            className="overview-list__row"
                            onClick={() => setSelectedAccount(account)}
                        >
                            <ItemIcon type="account" iconType={account.iconType} iconId={account.icon} color={account.color} size={24} />
                            <span className="overview-list__title">{account.name}</span>
                            <span className="overview-widget__list-amount overview-widget__amount">{count}</span>
                        </button>
                    ))}
                </div>
            )}

            {selectedAccount && (
                <ReconciliationStatementDialog account={selectedAccount} onClose={() => { setSelectedAccount(null); reload(); }} />
            )}
        </WidgetCard>
    );
}
