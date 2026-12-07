import { useMemo, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import {
    mdiArrowRight,
    mdiBankTransfer,
    mdiCheck,
    mdiChevronDown,
    mdiImageOutline,
    mdiScaleBalance,
} from '@mdi/js';
import type { TransactionInfoResponse } from '@/api/types';
import { ItemIcon } from '@/components/base/item-icon';
import {
    formatDayLabel,
    formatTransactionDate,
    formatTransactionTime,
    formatTransactionZone,
    formatWeekday,
    getTransactionDisplayAmount,
    getTransactionViewType,
    groupTransactionsByDay,
    TRANSACTION_TYPE_EXPENSE,
    TRANSACTION_TYPE_INCOME,
    TRANSACTION_TYPE_TRANSFER,
} from '@/features/transactions/transaction-utils';

type TimeFilter = 'all' | 'this-month' | 'this-week' | 'today';
type AmountFilter = 'all' | 'income' | 'expense';

const TIME_FILTERS: Array<{ value: TimeFilter; label: string }> = [
    { value: 'all', label: 'All dates' },
    { value: 'this-month', label: 'This month' },
    { value: 'this-week', label: 'This week' },
    { value: 'today', label: 'Today' },
];

function inTimeFilter(date: string, filter: TimeFilter): boolean {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    if (filter === 'all') {
        return true;
    }
    if (filter === 'this-month') {
        return date.startsWith(today.slice(0, 7));
    }
    if (filter === 'this-week') {
        const start = new Date(now);
        start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
        const weekStart = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
        return date >= weekStart;
    }
    return date === today;
}

function TransactionCategoryIcon({ transaction }: { transaction: TransactionInfoResponse }) {
    if (transaction.type === TRANSACTION_TYPE_TRANSFER) {
        return (
            <span className="folio-item-icon" style={{ background: 'rgba(239, 118, 36, 0.12)', color: '#ef7624' }}>
                <MdiIcon path={mdiBankTransfer} size={20} />
            </span>
        );
    }
    if (transaction.type !== TRANSACTION_TYPE_INCOME && transaction.type !== TRANSACTION_TYPE_EXPENSE) {
        return (
            <span className="folio-item-icon" style={{ background: 'rgba(120, 120, 120, 0.12)', color: '#8a8178' }}>
                <MdiIcon path={mdiScaleBalance} size={20} />
            </span>
        );
    }
    if (!transaction.category) {
        return (
            <span className="folio-item-icon" style={{ background: 'rgba(120, 120, 120, 0.12)', color: '#8a8178' }}>
                <MdiIcon path={mdiScaleBalance} size={20} />
            </span>
        );
    }
    return (
        <ItemIcon
            type="category"
            iconType={transaction.category.iconType}
            iconId={transaction.category.icon}
            color={transaction.category.color}
            size={32}
        />
    );
}

function TransactionAmount({ transaction }: { transaction: TransactionInfoResponse }) {
    if (transaction.type === TRANSACTION_TYPE_INCOME) {
        return <span className="text-income">+{getTransactionDisplayAmount(transaction)}</span>;
    }
    if (transaction.type === TRANSACTION_TYPE_EXPENSE) {
        return <span className="text-expense">-{getTransactionDisplayAmount(transaction)}</span>;
    }
    return <span>{getTransactionDisplayAmount(transaction)}</span>;
}

interface TransactionsTableProps {
    transactions: TransactionInfoResponse[];
}

export function TransactionsTable({ transactions }: TransactionsTableProps) {
    const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
    const [amountFilter, setAmountFilter] = useState<AmountFilter>('all');
    const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
    const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);

    const allCategories = useMemo(() => {
        const names = new Map<string, string>();
        transactions.forEach((transaction) => {
            if (transaction.category && !names.has(transaction.category.id)) {
                names.set(transaction.category.id, transaction.category.name);
            }
        });
        return [...names.entries()].sort((a, b) => (a[1] < b[1] ? -1 : 1));
    }, [transactions]);

    const allAccounts = useMemo(() => {
        const names = new Map<string, string>();
        transactions.forEach((transaction) => {
            if (transaction.sourceAccount && !names.has(transaction.sourceAccount.id)) {
                names.set(transaction.sourceAccount.id, transaction.sourceAccount.name);
            }
            if (transaction.destinationAccount && !names.has(transaction.destinationAccount.id)) {
                names.set(transaction.destinationAccount.id, transaction.destinationAccount.name);
            }
        });
        return [...names.entries()].sort((a, b) => (a[1] < b[1] ? -1 : 1));
    }, [transactions]);

    const filtered = useMemo(() => {
        return transactions.filter((transaction) => {
            if (!inTimeFilter(formatTransactionDate(transaction), timeFilter)) {
                return false;
            }
            const viewType = getTransactionViewType(transaction);
            if (amountFilter === 'income' && viewType !== 'income') {
                return false;
            }
            if (amountFilter === 'expense' && viewType !== 'expense') {
                return false;
            }
            if (selectedCategories.length > 0 && (!transaction.category || !selectedCategories.includes(transaction.category.id))) {
                return false;
            }
            const accountIds = [transaction.sourceAccountId, transaction.destinationAccountId].filter(Boolean);
            if (selectedAccounts.length > 0 && !accountIds.some((id) => selectedAccounts.includes(id))) {
                return false;
            }
            return true;
        });
    }, [transactions, timeFilter, amountFilter, selectedCategories, selectedAccounts]);

    const groups = useMemo(() => groupTransactionsByDay(filtered), [filtered]);

    const toggleCategory = (id: string) => {
        setSelectedCategories((current) =>
            current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
        );
    };

    const toggleAccount = (id: string) => {
        setSelectedAccounts((current) =>
            current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
        );
    };

    return (
        <div className="folio-table-wrap">
            <table className="folio-table">
                <thead>
                    <tr>
                        <th style={{ width: '1%' }}>
                            <Menu
                                portal
                                trigger={({ toggle }) => (
                                    <button type="button" className="folio-th-btn" onClick={toggle}>
                                        Time <MdiIcon path={mdiChevronDown} size={16} />
                                    </button>
                                )}
                            >
                                {(close) =>
                                    TIME_FILTERS.map((option) => (
                                        <button
                                            key={option.value}
                                            type="button"
                                            role="menuitemradio"
                                            aria-checked={timeFilter === option.value}
                                            className={cn('folio-menu__item', timeFilter === option.value && 'folio-menu__item--active')}
                                            onClick={() => {
                                                setTimeFilter(option.value);
                                                close();
                                            }}
                                        >
                                            <span className="w-4">
                                                {timeFilter === option.value && <MdiIcon path={mdiCheck} size={16} />}
                                            </span>
                                            {option.label}
                                        </button>
                                    ))
                                }
                            </Menu>
                        </th>
                        <th style={{ width: '1%' }}>
                            <Menu
                                portal
                                trigger={({ toggle }) => (
                                    <button type="button" className="folio-th-btn" onClick={toggle}>
                                        Category <MdiIcon path={mdiChevronDown} size={16} />
                                    </button>
                                )}
                            >
                                {() =>
                                    allCategories.map(([id, name]) => (
                                        <button
                                            key={id}
                                            type="button"
                                            role="menuitemcheckbox"
                                            aria-checked={selectedCategories.includes(id)}
                                            className="folio-menu__item"
                                            onClick={() => toggleCategory(id)}
                                        >
                                            <span className="w-4">
                                                {selectedCategories.includes(id) && <MdiIcon path={mdiCheck} size={16} />}
                                            </span>
                                            {name}
                                        </button>
                                    ))
                                }
                            </Menu>
                        </th>
                        <th style={{ width: '1%', textAlign: 'end' }}>
                            <Menu
                                portal
                                align="end"
                                trigger={({ toggle }) => (
                                    <button type="button" className="folio-th-btn" onClick={toggle}>
                                        Amount <MdiIcon path={mdiChevronDown} size={16} />
                                    </button>
                                )}
                            >
                                {(close) =>
                                    ([
                                        ['all', 'All amounts'],
                                        ['income', 'Income only'],
                                        ['expense', 'Expense only'],
                                    ] as Array<[AmountFilter, string]>).map(([value, label]) => (
                                        <button
                                            key={value}
                                            type="button"
                                            role="menuitemradio"
                                            aria-checked={amountFilter === value}
                                            className={cn('folio-menu__item', amountFilter === value && 'folio-menu__item--active')}
                                            onClick={() => {
                                                setAmountFilter(value);
                                                close();
                                            }}
                                        >
                                            <span className="w-4">
                                                {amountFilter === value && <MdiIcon path={mdiCheck} size={16} />}
                                            </span>
                                            {label}
                                        </button>
                                    ))
                                }
                            </Menu>
                        </th>
                        <th style={{ width: '1%' }}>
                            <Menu
                                portal
                                trigger={({ toggle }) => (
                                    <button type="button" className="folio-th-btn" onClick={toggle}>
                                        Account <MdiIcon path={mdiChevronDown} size={16} />
                                    </button>
                                )}
                            >
                                {() =>
                                    allAccounts.map(([id, name]) => (
                                        <button
                                            key={id}
                                            type="button"
                                            role="menuitemcheckbox"
                                            aria-checked={selectedAccounts.includes(id)}
                                            className="folio-menu__item"
                                            onClick={() => toggleAccount(id)}
                                        >
                                            <span className="w-4">
                                                {selectedAccounts.includes(id) && <MdiIcon path={mdiCheck} size={16} />}
                                            </span>
                                            {name}
                                        </button>
                                    ))
                                }
                            </Menu>
                        </th>
                        <th style={{ width: '1%' }}>Tags</th>
                        <th>Description</th>
                    </tr>
                </thead>
                <tbody>
                    {groups.length === 0 && (
                        <tr>
                            <td colSpan={6} className="text-center text-medium-emphasis" style={{ padding: '40px 16px' }}>
                                No transaction data
                            </td>
                        </tr>
                    )}
                    {groups.map((group) => (
                        <DayRows key={group.date} date={group.date} items={group.items} />
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function DayRows({ date, items }: { date: string; items: TransactionInfoResponse[] }) {
    return (
        <>
            <tr className="folio-table__day">
                <td colSpan={6}>
                    <span className="me-2">{formatDayLabel(date)}</span>
                    <span className="folio-date-chip">{formatWeekday(date)}</span>
                </td>
            </tr>
            {items.map((transaction) => {
                const viewType = getTransactionViewType(transaction);
                const hasPicture = !!transaction.pictures && transaction.pictures.length > 0;

                return (
                    <tr key={transaction.id}>
                        <td className="folio-time-cell">
                            {formatTransactionTime(transaction)}
                            <span className="folio-time-cell__zone">{formatTransactionZone(transaction)}</span>
                        </td>
                        <td className="folio-category-cell">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <TransactionCategoryIcon transaction={transaction} />
                                <span className="text-truncate">
                                    {viewType === 'transfer'
                                        ? 'Transfer'
                                        : viewType === 'modify-balance'
                                          ? 'Modify Balance'
                                          : transaction.category?.name}
                                </span>
                            </div>
                        </td>
                        <td className="folio-amount-cell">
                            <TransactionAmount transaction={transaction} />
                        </td>
                        <td className="whitespace-nowrap">
                            {viewType === 'transfer' ? (
                                <span className="inline-flex items-center gap-1">
                                    <span className="text-truncate">{transaction.sourceAccount?.name}</span>
                                    <MdiIcon path={mdiArrowRight} size={14} />
                                    <span className="text-truncate">{transaction.destinationAccount?.name}</span>
                                </span>
                            ) : (
                                <span className="text-truncate">{transaction.sourceAccount?.name}</span>
                            )}
                        </td>
                        <td>
                            <div className="flex flex-wrap gap-1">
                                {(transaction.tags ?? []).map((tag) => (
                                    <span key={tag.id} className="folio-chip">
                                        <span>{tag.name}</span>
                                    </span>
                                ))}
                            </div>
                        </td>
                        <td>
                            <div className="flex items-center gap-1.5">
                                <span className="text-truncate">{transaction.comment}</span>
                                {hasPicture && (
                                    <MdiIcon path={mdiImageOutline} size={16} className="opacity-60" />
                                )}
                            </div>
                        </td>
                    </tr>
                );
            })}
        </>
    );
}
