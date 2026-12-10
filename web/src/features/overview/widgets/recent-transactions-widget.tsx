import { useState } from 'react';
import { mdiHistory, mdiPencilBoxOutline } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { ItemIcon } from '@/components/base/item-icon';
import type { TransactionInfoResponse } from '@/api/types';
import { AddTransactionDialog } from '@/features/transactions/add-transaction-dialog';
import {
    getTransactionDisplayAmount,
    getTransactionViewType,
} from '@/features/transactions/transaction-utils';
import { useRecentTransactions } from '../overview-data';
import { WidgetCard } from './widget-card';

interface RecentTransactionsWidgetProps {
    title?: string;
    settings: Record<string, unknown>;
}

function asStringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function RecentTransactionsWidget({ title, settings }: RecentTransactionsWidgetProps) {
    const itemCount = typeof settings['itemCount'] === 'number' ? settings['itemCount'] : 3;
    const accountIds = asStringArray(settings['accountIds']);
    const categoryIds = asStringArray(settings['categoryIds']);
    const keyword = typeof settings['keyword'] === 'string' ? settings['keyword'] : '';
    const tagFilter = typeof settings['tagFilter'] === 'string' ? settings['tagFilter'] : '';
    const amountFilter = typeof settings['amountFilter'] === 'string' ? settings['amountFilter'] : '';
    const { data, loading, error, reload } = useRecentTransactions(
        itemCount,
        accountIds,
        categoryIds,
        keyword,
        tagFilter,
        amountFilter,
    );
    const [selected, setSelected] = useState<TransactionInfoResponse | null>(null);

    return (
        <WidgetCard
            title={title || 'Recent Transactions'}
            icon={mdiHistory}
            className="overview-widget--list"
            bodyClassName="overview-widget__list-body"
        >
            {!loading && !!error && !data?.length ? (
                <div className="overview-widget__empty"><span>{error}</span></div>
            ) : !data?.length ? (
                <div className="overview-widget__empty"><span>{loading ? 'Loading…' : 'No data'}</span></div>
            ) : (
                <div className="overview-list">
                    {data.map((transaction) => {
                        const viewType = getTransactionViewType(transaction);
                        const color = transaction.category?.color;
                        return (
                            <button
                                key={transaction.id}
                                type="button"
                                className="overview-list__row overview-list__row--two-line"
                                onClick={() => setSelected(transaction)}
                            >
                                {color ? (
                                    <ItemIcon type="category" iconType={transaction.category?.iconType} iconId={transaction.category?.icon ?? ''} color={color} size={24} />
                                ) : (
                                    <span className="overview-list__fallback-icon"><MdiIcon path={mdiPencilBoxOutline} size={20} /></span>
                                )}
                                <span className="min-w-0 flex-1 text-start">
                                    <span className="overview-list__title block">{transaction.category?.name || viewType}</span>
                                    <span className="overview-widget__caption block text-truncate">
                                        {`${new Date(transaction.time * 1000).toLocaleString()} · ${transaction.sourceAccount?.name ?? ''}${transaction.comment ? ` · ${transaction.comment}` : ''}`}
                                    </span>
                                </span>
                                <span className={`overview-widget__list-amount overview-widget__amount ${viewType === 'income' ? 'text-income' : viewType === 'expense' ? 'text-expense' : ''}`}>
                                    {getTransactionDisplayAmount(transaction)}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            {selected && <AddTransactionDialog portal editingTransaction={selected} initialViewMode="view" onClose={() => { setSelected(null); reload(); }} />}
        </WidgetCard>
    );
}
