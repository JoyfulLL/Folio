import { useEffect, useMemo, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { PageLayout } from '@/components/desktop/page-layout';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import { request } from '@/api/client';
import type { TransactionInfoResponse } from '@/api/types';
import { ItemIcon } from '@/components/base/item-icon';
import {
    mdiCalendarRangeOutline,
    mdiChevronDown,
    mdiChevronLeft,
    mdiChevronRight,
    mdiDeleteSweepOutline,
    mdiDownloadOutline,
    mdiFileDocumentOutline,
    mdiImageMultipleOutline,
    mdiMagnify,
    mdiPlus,
    mdiRefresh,
    mdiTableLarge,
    mdiTextRecognition,
    mdiUploadOutline,
    mdiViewGridOutline,
} from '@mdi/js';
import {
    formatDayLabel,
    formatTransactionDate,
    getTransactionDisplayAmount,
    getTransactionViewType,
    groupTransactionsByDay,
    TRANSACTION_TYPE_EXPENSE,
    TRANSACTION_TYPE_INCOME,
} from '@/features/transactions/transaction-utils';
import { formatMoney } from '@/shared/lib/money';
import { TransactionsTable } from '@/features/transactions/transactions-table';
import { AddTransactionDialog } from '@/features/transactions/add-transaction-dialog';
import { useTransactionsStore } from '@/stores/transactions';

type PageType = 'list' | 'gallery' | 'calendar';
type TypeFilter = 'all' | 'modify-balance' | 'income' | 'expense' | 'transfer';

const PAGE_TYPES: Array<{ value: PageType; label: string; icon: string }> = [
    { value: 'list', label: 'List', icon: mdiTableLarge },
    { value: 'gallery', label: 'Gallery', icon: mdiViewGridOutline },
    { value: 'calendar', label: 'Calendar', icon: mdiCalendarRangeOutline },
];

const TYPE_FILTERS: Array<{ value: TypeFilter; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'modify-balance', label: 'Modify Balance' },
    { value: 'income', label: 'Income' },
    { value: 'expense', label: 'Expense' },
    { value: 'transfer', label: 'Transfer' },
];

const PER_PAGE_OPTIONS = [10, 25, 50, 100];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_COUNT = 24;

interface MonthOption {
    label: string;
    start: string;
    end: string;
    startTime: number;
    endTime: number;
}

function buildMonths(): MonthOption[] {
    const options: MonthOption[] = [];
    const now = new Date();

    for (let index = 0; index < MONTH_COUNT; index++) {
        const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
        const year = date.getFullYear();
        const month = date.getMonth();
        const label = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date);
        const pad = (value: number) => String(value).padStart(2, '0');
        options.push({
            label,
            start: `${year}-${pad(month + 1)}-01`,
            end: `${year}-${pad(month + 1)}-${pad(new Date(year, month + 1, 0).getDate())}`,
            startTime: Math.floor(Date.UTC(year, month, 1) / 1000),
            endTime: Math.floor(Date.UTC(year, month + 1, 1) / 1000),
        });
    }

    return options;
}

const MONTHS = buildMonths();

interface CalendarCell {
    key: string;
    day: number;
    muted: boolean;
    income: boolean;
    expense: boolean;
}

function buildCalendarCells(transactions: TransactionInfoResponse[], month: MonthOption): CalendarCell[] {
    const [year, monthNumber] = month.start.split('-').map(Number);
    const firstOffset = (new Date(year, monthNumber - 1, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, monthNumber, 0).getDate();
    const previousMonthDays = new Date(year, monthNumber - 1, 0).getDate();
    const marks = new Map<number, { income: boolean; expense: boolean }>();

    transactions.forEach((transaction) => {
        const day = Number(formatTransactionDate(transaction).slice(8, 10));
        const current = marks.get(day) ?? { income: false, expense: false };
        if (transaction.type === TRANSACTION_TYPE_INCOME) {
            current.income = true;
        }
        if (transaction.type === TRANSACTION_TYPE_EXPENSE) {
            current.expense = true;
        }
        marks.set(day, current);
    });

    return Array.from({ length: 42 }, (_, index) => {
        const dayNumber = index - firstOffset + 1;
        const inMonth = dayNumber >= 1 && dayNumber <= daysInMonth;
        const mark = inMonth ? marks.get(dayNumber) : undefined;
        return {
            key: `cell-${index}`,
            day: inMonth ? dayNumber : dayNumber < 1 ? previousMonthDays + dayNumber : dayNumber - daysInMonth,
            muted: !inMonth,
            income: !!mark?.income,
            expense: !!mark?.expense,
        };
    });
}

export function TransactionListPage() {
    const [pageType, setPageType] = useState<PageType>('list');
    const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
    const [perPage, setPerPage] = useState(25);
    const [monthIndex, setMonthIndex] = useState(0);
    const [page, setPage] = useState(1);
    const [keyword, setKeyword] = useState('');
    const [appliedKeyword, setAppliedKeyword] = useState('');
    const [transactions, setTransactions] = useState<TransactionInfoResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const openAddDialog = useTransactionsStore((state) => state.openAddDialog);
    const refreshKey = useTransactionsStore((state) => state.refreshKey);

    const month = MONTHS[monthIndex];

    useEffect(() => {
        let cancelled = false;

        async function load(): Promise<void> {
            setLoading(true);
            setError('');

            try {
                const items = await request<TransactionInfoResponse[]>('get', `v1/transactions/list/all.json?trim_account=true&with_pictures=true&trim_category=true&trim_tag=true&start_time=${month.startTime}&end_time=${month.endTime}`);
                if (!cancelled) {
                    setTransactions(items);
                    setPage(1);
                }
            } catch (err) {
                if (!cancelled) {
                    setTransactions([]);
                    setError(err instanceof Error ? err.message : 'Unable to load transactions');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        void load();
        return () => {
            cancelled = true;
        };
    }, [month.startTime, month.endTime, refreshKey]);

    const filtered = useMemo(() => {
        const needle = appliedKeyword.trim().toLowerCase();
        return transactions.filter((transaction) => {
            const viewType = getTransactionViewType(transaction);
            if (typeFilter !== 'all' && viewType !== typeFilter) {
                return false;
            }
            if (!needle) {
                return true;
            }
            const haystack = [
                transaction.comment ?? '',
                transaction.category?.name ?? '',
                transaction.sourceAccount?.name ?? '',
                transaction.destinationAccount?.name ?? '',
                (transaction.tags ?? []).map((tag) => tag.name).join(' '),
            ]
                .join(' ')
                .toLowerCase();
            return haystack.includes(needle);
        });
    }, [transactions, typeFilter, appliedKeyword]);

    const totals = useMemo(() => {
        return filtered.reduce(
            (result, transaction) => {
                const amount = Number.parseFloat(transaction.sourceAmount);
                if (!Number.isFinite(amount)) {
                    return result;
                }
                if (transaction.type === TRANSACTION_TYPE_INCOME) {
                    result.income += amount;
                } else if (transaction.type === TRANSACTION_TYPE_EXPENSE) {
                    result.expense += amount;
                }
                return result;
            },
            { income: 0, expense: 0 },
        );
    }, [filtered]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    const currentPage = Math.min(page, totalPages);
    const paged = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

    const shiftMonth = (delta: number) => {
        setMonthIndex((index) => Math.min(MONTHS.length - 1, Math.max(0, index + delta)));
        setPage(1);
    };

    const navItems = (
        <>
            <div className="mb-2">
                <div className="folio-seg" role="tablist" aria-label="Page type">
                    {PAGE_TYPES.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            role="tab"
                            aria-selected={pageType === option.value}
                            className={cn('folio-seg__btn', pageType === option.value && 'folio-seg__btn--active')}
                            onClick={() => setPageType(option.value)}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            </div>

            <hr className="folio-divider" />

            <div className="mb-3">
                <span className="folio-nav-label mb-1 block text-body-medium">Transaction Type</span>
                <select
                    className="folio-select"
                    value={typeFilter}
                    onChange={(event) => {
                        setTypeFilter(event.target.value as TypeFilter);
                        setPage(1);
                    }}
                >
                    {TYPE_FILTERS.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>
            </div>

            <div className="mb-3">
                <span className="folio-nav-label mb-1 block text-body-medium">Transactions Per Page</span>
                <select
                    className="folio-select"
                    value={perPage}
                    onChange={(event) => {
                        setPerPage(Number(event.target.value));
                        setPage(1);
                    }}
                >
                    {PER_PAGE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                            {option}
                        </option>
                    ))}
                </select>
            </div>

            <hr className="folio-divider" />

            {MONTHS.map((option, index) => (
                <li key={option.label} className="nav-link">
                    <a
                        href="#"
                        className={cn(index === monthIndex && 'router-link-exact-active')}
                        aria-current={index === monthIndex ? 'page' : undefined}
                        onClick={(event) => {
                            event.preventDefault();
                            setMonthIndex(index);
                            setPage(1);
                        }}
                    >
                        <span className="nav-item-title text-truncate">{option.label}</span>
                    </a>
                </li>
            ))}
        </>
    );

    return (
        <PageLayout navItems={navItems}>
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Transaction List</span>

                    <div className="folio-btn-group">
                        <button type="button" className="folio-btn folio-btn--tonal" onClick={openAddDialog}>
                            <MdiIcon path={mdiPlus} size={18} /> Add
                        </button>
                        <Menu
                            align="end"
                            trigger={({ toggle }) => (
                                <button type="button" className="folio-btn folio-btn--tonal folio-btn--split" aria-label="More" onClick={toggle}>
                                    <MdiIcon path={mdiChevronDown} size={16} />
                                </button>
                            )}
                        >
                            {(close) => (
                                <>
                                    {[
                                        { label: 'Batch Import', icon: mdiUploadOutline },
                                        { label: 'AI Text Recognition', icon: mdiTextRecognition },
                                        { label: 'AI Image Recognition', icon: mdiImageMultipleOutline },
                                        { label: 'Transaction Templates', icon: mdiFileDocumentOutline },
                                    ].map((item) => (
                                        <button key={item.label} type="button" className="folio-menu__item" onClick={close}>
                                            <MdiIcon path={item.icon} size={18} />
                                            {item.label}
                                        </button>
                                    ))}
                                </>
                            )}
                        </Menu>
                    </div>

                    <button type="button" className="folio-btn ms-2">
                        <MdiIcon path={mdiUploadOutline} size={18} /> Import
                    </button>
                    <button type="button" className="folio-btn ms-1">
                        <MdiIcon path={mdiDownloadOutline} size={18} /> Export
                    </button>
                    <button
                        type="button"
                        className="folio-btn folio-btn--icon ms-1"
                        aria-label="Refresh"
                        onClick={() => useTransactionsStore.getState().requestRefresh()}
                    >
                        <MdiIcon path={mdiRefresh} size={22} />
                    </button>

                    <div className="ms-auto">
                        <label className="folio-field" style={{ inlineSize: '20rem' }}>
                            <MdiIcon path={mdiMagnify} size={20} className="opacity-60" />
                            <input
                                type="search"
                                placeholder="Filter transaction description"
                                value={keyword}
                                onChange={(event) => setKeyword(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                        setAppliedKeyword(keyword);
                                        setPage(1);
                                    }
                                }}
                            />
                        </label>
                    </div>

                    <button type="button" className="folio-btn folio-btn--icon ms-1" aria-label="More">
                        <MdiIcon path={mdiDeleteSweepOutline} size={20} />
                    </button>
                </div>

                <div className="transaction-list-datetime-range flex items-center gap-3 px-[18px] pb-3" style={{ flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className="folio-btn folio-btn--icon"
                        aria-label="Previous period"
                        onClick={() => shiftMonth(-1)}
                        disabled={monthIndex === 0}
                    >
                        <MdiIcon path={mdiChevronLeft} size={22} />
                    </button>
                    <span className="text-body-medium text-medium-emphasis">
                        {month.start} - {month.end}
                    </span>
                    <button
                        type="button"
                        className="folio-btn folio-btn--icon"
                        aria-label="Next period"
                        onClick={() => shiftMonth(1)}
                        disabled={monthIndex === MONTHS.length - 1}
                    >
                        <MdiIcon path={mdiChevronRight} size={22} />
                    </button>

                    <div className="ms-auto flex items-center gap-4 text-body-medium">
                        <span>
                            Total Income{' '}
                            <span className="text-income font-weight-bold">{formatMoney(totals.income)}</span>
                        </span>
                        <span>
                            Total Expense{' '}
                            <span className="text-expense font-weight-bold">{formatMoney(totals.expense)}</span>
                        </span>
                    </div>
                </div>

                {loading && (
                    <div className="px-[18px] pb-4 text-center text-medium-emphasis text-body-medium">Loading…</div>
                )}

                {!loading && error && (
                    <div className="px-[18px] pb-4 text-center text-red-500 text-body-medium">{error}</div>
                )}

                {!loading && !error && pageType === 'list' && <TransactionsTable transactions={paged} />}

                {!loading && !error && pageType === 'gallery' && <GalleryView transactions={paged} />}

                {!loading && !error && pageType === 'calendar' && <CalendarView transactions={filtered} month={month} />}

                {!loading && !error && (
                    <div className="folio-pagination">
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon"
                            aria-label="Previous page"
                            disabled={currentPage <= 1}
                            onClick={() => setPage(currentPage - 1)}
                        >
                            <MdiIcon path={mdiChevronLeft} size={20} />
                        </button>
                        {Array.from({ length: totalPages }, (_, index) => (
                            <button
                                key={index}
                                type="button"
                                className={cn('folio-btn folio-btn--icon', currentPage === index + 1 && 'folio-btn--tonal')}
                                aria-label={`Page ${index + 1}`}
                                aria-current={currentPage === index + 1 ? 'page' : undefined}
                                onClick={() => setPage(index + 1)}
                            >
                                {index + 1}
                            </button>
                        ))}
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon"
                            aria-label="Next page"
                            disabled={currentPage >= totalPages}
                            onClick={() => setPage(currentPage + 1)}
                        >
                            <MdiIcon path={mdiChevronRight} size={20} />
                        </button>
                    </div>
                )}
            </section>

            <AddTransactionDialog />
        </PageLayout>
    );
}

function GalleryView({ transactions }: { transactions: TransactionInfoResponse[] }) {
    const groups = groupTransactionsByDay(transactions);

    return (
        <div className="px-[18px] pb-4">
            {groups.map((group) => (
                <div key={group.date} className="mb-4">
                    <div className="mb-2 flex items-center gap-2 text-body-medium text-medium-emphasis">
                        <span>{formatDayLabel(group.date)}</span>
                    </div>
                    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
                        {group.items.map((transaction) => {
                            const viewType = getTransactionViewType(transaction);
                            return (
                                <div
                                    key={transaction.id}
                                    className="flex flex-col items-center gap-2 rounded-[16px] p-3"
                                    style={{ background: 'rgba(var(--v-theme-on-surface), 0.04)' }}
                                >
                                    <span
                                        className="flex size-[120px] items-center justify-center rounded-[16px]"
                                        style={{
                                            background: transaction.category
                                                ? `${transaction.category.color}1f`
                                                : 'rgba(120,120,120,0.12)',
                                            color: transaction.category?.color ?? '#8a8178',
                                        }}
                                    >
                                        <ItemIcon
                                            type="category"
                                            iconType={transaction.category?.iconType}
                                            iconId={transaction.category?.icon ?? '1'}
                                            color={transaction.category?.color ?? '#8a8178'}
                                            size={56}
                                        />
                                    </span>
                                    <span className="text-body-medium text-truncate" title={transaction.comment}>
                                        {transaction.comment || '—'}
                                    </span>
                                    <span className={cn('text-body-medium font-weight-bold', viewType === 'income' && 'text-income', viewType === 'expense' && 'text-expense')}>
                                        {viewType === 'expense' ? '-' : viewType === 'income' ? '+' : ''}
                                        {getTransactionDisplayAmount(transaction)}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
    );
}

function CalendarView({ transactions, month }: { transactions: TransactionInfoResponse[]; month: MonthOption }) {
    const cells = useMemo(() => buildCalendarCells(transactions, month), [transactions, month]);

    return (
        <div className="px-[18px] pb-4">
            <div className="folio-calendar">
                <div className="folio-calendar__weekdays">
                    {WEEKDAYS.map((weekday) => (
                        <span key={weekday}>{weekday}</span>
                    ))}
                </div>
                <div className="folio-calendar__grid">
                    {cells.map((cell) => (
                        <div key={cell.key} className={cn('folio-calendar__cell', cell.muted && 'folio-calendar__cell--muted')}>
                            <span>{cell.day}</span>
                            <span className="folio-calendar__dots">
                                {cell.income && <span className="folio-calendar__dot bg-income" />}
                                {cell.expense && <span className="folio-calendar__dot bg-expense" />}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
