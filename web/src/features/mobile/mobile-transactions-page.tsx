import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import moment from 'moment';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { cn } from '@/shared/lib/utils';
import { listAccounts } from '@/api/accounts';
import { listCategories } from '@/api/categories';
import { getTransactionAmounts, listTransactions, listTransactionsByMonth } from '@/api/transactions';
import type { AccountInfoResponse, TransactionCategoryInfoResponse, TransactionInfoResponse } from '@/api/types';
import { ItemIcon } from '@/components/base/item-icon';
import {
    formatDayLabel,
    formatTransactionDate,
    formatTransactionTime,
    getTransactionDisplayAmount,
    getTransactionViewType,
    groupTransactionsByDay,
    TRANSACTION_TYPE_EXPENSE,
    TRANSACTION_TYPE_INCOME,
    TRANSACTION_TYPE_MODIFY_BALANCE,
    TRANSACTION_TYPE_TRANSFER,
} from '@/features/transactions/transaction-utils';
import { sumAmounts } from '@/features/overview/overview-data';
import { centsToNumber, countCents } from '@/shared/lib/money';
import { useTransactionsStore } from '@/stores/transactions';
import { MobileFixedNav, MobileListGroup, MobileSegmented, MobileSkeletonList } from '@/features/mobile/mobile-ui';
import { MobileNavbarPortal, useMobileNavbarTitle } from '@/features/mobile/mobile-navbar-portal';
import { prepareAmountKeyboard } from '@/features/mobile/amount-keyboard';
import { MobileAccountSelector } from '@/features/mobile/mobile-account-selector';
import { MobileCategorySelector } from '@/features/mobile/mobile-category-selector';
import { DateRangeSelectionSheet, ListItemSelectionSheet } from '@/features/mobile/sheets';
import {
    mdiArrowLeft,
    mdiArrowRight,
    mdiBankTransfer,
    mdiCalendarRangeOutline,
    mdiCheck,
    mdiChevronLeft,
    mdiChevronRight,
    mdiDotsVertical,
    mdiMagnify,
    mdiPlus,
    mdiScaleBalance,
    mdiTableLarge,
    mdiViewGridOutline,
} from '@mdi/js';

type PageType = 'list' | 'gallery' | 'calendar';
type TypeFilter = 'all' | 'modify-balance' | 'income' | 'expense' | 'transfer';

const PAGE_TYPES: Array<{ value: PageType; label: string; icon: string }> = [
    { value: 'list', label: 'List', icon: mdiTableLarge },
    { value: 'gallery', label: 'Gallery', icon: mdiViewGridOutline },
    { value: 'calendar', label: 'Calendar', icon: mdiCalendarRangeOutline },
];

const TYPE_FILTERS: Array<{ value: TypeFilter; label: string }> = [
    { value: 'all', label: 'All Types' },
    { value: 'modify-balance', label: 'Modify Balance' },
    { value: 'income', label: 'Income' },
    { value: 'expense', label: 'Expense' },
    { value: 'transfer', label: 'Transfer' },
];

const AMOUNT_FILTER_LABELS: Record<string, string> = {
    gt: 'Greater than',
    lt: 'Less than',
    eq: 'Equal to',
    ne: 'Not equal to',
    bt: 'Between',
    nb: 'Not between',
};

function formatAmountFilterLabel(value: string): string {
    const [type = '', ...params] = value.split(':');
    const label = AMOUNT_FILTER_LABELS[type] ?? 'Amount';
    return params.length > 0 ? `${label} ${params.join('–')}` : label;
}

const MONTH_COUNT = 12;
const PAGE_SIZE = 50;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const TYPE_FILTER_VALUES: Record<Exclude<TypeFilter, 'all'>, number> = {
    'modify-balance': TRANSACTION_TYPE_MODIFY_BALANCE,
    income: TRANSACTION_TYPE_INCOME,
    expense: TRANSACTION_TYPE_EXPENSE,
    transfer: TRANSACTION_TYPE_TRANSFER,
};

interface MonthOption {
    label: string;
    startTime: number;
    endTime: number;
}

function buildMonths(): MonthOption[] {
    return Array.from({ length: MONTH_COUNT }, (_, index) => {
        const date = moment().startOf('month').subtract(index, 'month');
        return {
            label: date.format('YYYY-MM'),
            startTime: date.unix(),
            // The list endpoints take an inclusive max_time, so end on the last
            // second of the month instead of the first second of the next one.
            endTime: date.clone().add(1, 'month').unix() - 1,
        };
    });
}

const MONTHS = buildMonths();

interface DateRange {
    startTime: number;
    endTime: number;
}

function parseDateRangeParam(params: URLSearchParams): DateRange | null {
    const startText = params.get('minTime');
    const endText = params.get('maxTime');
    if (!startText || !endText) {
        return null;
    }

    const startTime = Number(startText);
    const endTime = Number(endText);
    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) {
        return null;
    }

    return { startTime, endTime };
}

function parseTypeParam(params: URLSearchParams): TypeFilter {
    const value = params.get('type');
    return value === 'modify-balance' || value === 'income' || value === 'expense' || value === 'transfer' ? value : 'all';
}

function formatRangeLabel(range: DateRange): string {
    const start = new Date(range.startTime * 1000);
    const lastMoment = new Date((range.endTime - 1) * 1000);
    const formatter = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

    if (start.toDateString() === lastMoment.toDateString()) {
        return formatter.format(start);
    }

    return `${formatter.format(start)} – ${formatter.format(lastMoment)}`;
}

function TransactionIcon({ transaction, size = 28 }: { transaction: TransactionInfoResponse; size?: number }) {
    if (transaction.type === 2) {
        return (
            <span className="mobile-icon-badge" style={{ background: 'rgba(239,118,36,.12)', color: '#ef7624' }}>
                <MdiIcon path={mdiBankTransfer} size={size} />
            </span>
        );
    }

    if (!transaction.category) {
        return (
            <span className="mobile-icon-badge">
                <MdiIcon path={mdiScaleBalance} size={size} />
            </span>
        );
    }

    return (
        <ItemIcon
            type="category"
            iconType={transaction.category.iconType}
            iconId={transaction.category.icon}
            color={transaction.category.color}
            size={size}
        />
    );
}

function TransactionAmount({ transaction }: { transaction: TransactionInfoResponse }) {
    const viewType = getTransactionViewType(transaction);
    const sign = viewType === 'income' ? '+' : viewType === 'expense' ? '-' : '';
    return (
        <span className={cn('mobile-transaction__amount', viewType === 'income' && 'text-income', viewType === 'expense' && 'text-expense')}>
            {sign}
            {getTransactionDisplayAmount(transaction)}
        </span>
    );
}

interface CalendarCell {
    key: string;
    day: number;
    muted: boolean;
    income: number;
    expense: number;
}

function buildCalendarCells(transactions: TransactionInfoResponse[], month: MonthOption): CalendarCell[] {
    const year = Number(month.label.slice(0, 4));
    const monthNumber = Number(month.label.slice(5, 7));
    const firstOffset = (new Date(year, monthNumber - 1, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, monthNumber, 0).getDate();
    const previousDays = new Date(year, monthNumber - 1, 0).getDate();
    const totals = new Map<number, { income: number; expense: number }>();

    transactions.forEach((transaction) => {
        const date = formatTransactionDate(transaction);
        if (!date.startsWith(month.label)) {
            return;
        }
        const day = Number(date.slice(8, 10));
        const current = totals.get(day) ?? { income: 0, expense: 0 };
        const amount = countCents(transaction.sourceAmount);
        if (Number.isFinite(amount)) {
            if (transaction.type === TRANSACTION_TYPE_INCOME) {
                current.income += amount;
            } else {
                current.expense += amount;
            }
        }
        totals.set(day, current);
    });

    return Array.from({ length: 42 }, (_, index) => {
        const dayNumber = index - firstOffset + 1;
        const inMonth = dayNumber >= 1 && dayNumber <= daysInMonth;
        const total = inMonth ? totals.get(dayNumber) : undefined;
        return {
            key: `calendar-${index}`,
            day: inMonth ? dayNumber : dayNumber < 1 ? previousDays + dayNumber : dayNumber - daysInMonth,
            muted: !inMonth,
            income: total?.income ?? 0,
            expense: total?.expense ?? 0,
        };
    });
}

export function MobileTransactionsPage() {
    const [searchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();
    const refreshKey = useTransactionsStore((state) => state.refreshKey);
    const [pageType, setPageType] = useState<PageType>('list');
    const [monthIndex, setMonthIndex] = useState(0);
    const [showSearch, setShowSearch] = useState(false);
    const [keywordInput, setKeywordInput] = useState('');
    const keyword = useDebouncedValue(keywordInput.trim(), 300);
    const [typeFilter, setTypeFilter] = useState<TypeFilter>(() => parseTypeParam(searchParams));
    const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(
        () => (searchParams.get('categoryIds') ?? '').split(',').filter(Boolean),
    );
    const [accountIds, setAccountIds] = useState<string[]>(
        () => (searchParams.get('accountIds') ?? '').split(',').filter(Boolean),
    );
    const [transactions, setTransactions] = useState<TransactionInfoResponse[]>([]);
    const [totalCount, setTotalCount] = useState<number | null>(null);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [rangeTotals, setRangeTotals] = useState({ income: 0, expense: 0 });
    const [calendarTransactions, setCalendarTransactions] = useState<TransactionInfoResponse[]>([]);
    const [calendarLoading, setCalendarLoading] = useState(false);
    const [categoryGroups, setCategoryGroups] = useState<Record<string, TransactionCategoryInfoResponse[]>>({});
    const [accountTree, setAccountTree] = useState<AccountInfoResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [showDateRangeSheet, setShowDateRangeSheet] = useState(false);
    const [showRangeSheet, setShowRangeSheet] = useState(false);
    const [showAll, setShowAll] = useState(false);
    const [showAccountSelector, setShowAccountSelector] = useState(false);
    const [showCategorySheet, setShowCategorySheet] = useState(false);
    const [customRange, setCustomRange] = useState<DateRange | null>(() => parseDateRangeParam(searchParams));
    const [amountFilter] = useState(() => searchParams.get('amountFilter') ?? '');
    const [tagFilter] = useState(() => searchParams.get('tagFilter') ?? '');
    const requestSeq = useRef(0);
    const loadingMoreRef = useRef(false);
    const loadMoreRef = useRef<() => void>(() => undefined);
    const sentinelRef = useRef<HTMLDivElement | null>(null);

    const month = MONTHS[monthIndex];
    useMobileNavbarTitle(PAGE_TYPES.find((type) => type.value === pageType)?.label ?? null);
    const range = customRange ?? (showAll ? { startTime: 0, endTime: 0 } : { startTime: month.startTime, endTime: month.endTime });
    const rangeLabel = customRange ? formatRangeLabel(customRange) : showAll ? 'All' : month.label;
    const calendarMonth = showAll && !customRange ? MONTHS[0] : month;
    const calendarMode = pageType === 'calendar';
    const minTime = range.startTime > 0 ? range.startTime * 1000 : 0;
    const maxTime = range.endTime > 0 ? range.endTime * 1000 + 999 : 0;
    const categoryFilterKey = selectedCategoryIds.join(',');
    const accountFilterKey = accountIds.join(',');

    const rangeItems = useMemo(() => [
        { key: 'all', title: 'All' },
        ...MONTHS.map((option, index) => ({ key: `month-${index}`, title: option.label })),
        { key: 'custom', title: 'Custom Date' },
    ], []);

    const selectedRangeKey = customRange ? 'custom' : showAll ? 'all' : `month-${monthIndex}`;

    function selectRange(key: string): void {
        if (key === 'custom') {
            setShowDateRangeSheet(true);
            return;
        }
        if (key === 'all') {
            setCustomRange(null);
            setShowAll(true);
            return;
        }
        setCustomRange(null);
        setShowAll(false);
        setMonthIndex(Number(key.replace('month-', '')) || 0);
    }

    function shiftRange(delta: number): void {
        if (showAll) {
            return;
        }

        if (customRange) {
            const length = customRange.endTime - customRange.startTime;
            setCustomRange({
                startTime: customRange.startTime + delta * length,
                endTime: customRange.endTime + delta * length,
            });
            return;
        }

        setMonthIndex((index) => Math.min(MONTHS.length - 1, Math.max(0, index - delta)));
    }

    // The original mobile page pages through v1/transactions/list.json with
    // infinite scrolling. Loading list/all.json for "All" downloads the whole
    // history and times out on large data sets.
    async function fetchPage(targetPage: number) {
        return listTransactions({
            maxTime,
            minTime,
            count: PAGE_SIZE,
            page: targetPage,
            withCount: targetPage <= 1,
            withPictures: true,
            type: typeFilter === 'all' ? undefined : TYPE_FILTER_VALUES[typeFilter],
            categoryIds: selectedCategoryIds.length > 0 ? selectedCategoryIds : undefined,
            accountIds: accountIds.length > 0 ? accountIds : undefined,
            tagFilter: tagFilter || undefined,
            amountFilter: amountFilter || undefined,
            keyword: keyword || undefined,
            matchMode: keyword ? 0 : undefined,
        });
    }

    useEffect(() => {
        const seq = requestSeq.current + 1;
        requestSeq.current = seq;
        loadingMoreRef.current = false;
        setLoadingMore(false);
        setHasMore(false);

        if (calendarMode) {
            setLoading(false);
            return;
        }

        let cancelled = false;
        let timer: number | undefined;
        const startedAt = Date.now();
        setLoading(true);
        setTransactions([]);
        setTotalCount(null);
        setPage(1);

        void fetchPage(1)
            .then((result) => {
                if (cancelled || seq !== requestSeq.current) {
                    return;
                }
                const count = typeof result.totalCount === 'number' ? result.totalCount : result.items.length;
                setTransactions(result.items);
                setTotalCount(count);
                setPage(1);
                setHasMore(result.items.length >= PAGE_SIZE && result.items.length < count);
            })
            .catch((error: unknown) => {
                if (!cancelled && seq === requestSeq.current) {
                    showSnackbarMessage(error instanceof Error ? error.message : 'Unable to load transactions');
                    setTransactions([]);
                    setTotalCount(0);
                }
            })
            .finally(() => {
                if (cancelled || seq !== requestSeq.current) {
                    return;
                }
                // Keep the Framework7-style skeleton visible through the page transition.
                const remaining = Math.max(0, 320 - (Date.now() - startedAt));
                timer = window.setTimeout(() => {
                    if (!cancelled && seq === requestSeq.current) {
                        setLoading(false);
                    }
                }, remaining);
            });

        return () => {
            cancelled = true;
            if (timer !== undefined) {
                window.clearTimeout(timer);
            }
        };
        // fetchPage depends on the primitive inputs listed below.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [calendarMode, minTime, maxTime, typeFilter, keyword, categoryFilterKey, accountFilterKey, amountFilter, tagFilter, refreshKey]);

    async function loadMore(): Promise<void> {
        if (loading || loadingMoreRef.current || !hasMore || calendarMode) {
            return;
        }

        const seq = requestSeq.current;
        const nextPage = page + 1;
        loadingMoreRef.current = true;
        setLoadingMore(true);

        try {
            const result = await fetchPage(nextPage);
            if (seq !== requestSeq.current) {
                return;
            }
            setTransactions((previous) => {
                const seen = new Set(previous.map((transaction) => transaction.id));
                return [...previous, ...result.items.filter((transaction) => !seen.has(transaction.id))];
            });
            setPage(nextPage);
            const count = typeof result.totalCount === 'number' ? result.totalCount : (totalCount ?? 0);
            if (typeof result.totalCount === 'number') {
                setTotalCount(result.totalCount);
            }
            setHasMore(result.items.length >= PAGE_SIZE && (count === 0 || nextPage * PAGE_SIZE < count));
        } catch (error) {
            if (seq === requestSeq.current) {
                showSnackbarMessage(error instanceof Error ? error.message : 'Unable to load transactions');
            }
        } finally {
            if (seq === requestSeq.current) {
                loadingMoreRef.current = false;
                setLoadingMore(false);
            }
        }
    }

    loadMoreRef.current = () => {
        void loadMore();
    };

    useEffect(() => {
        if (calendarMode || loading || !hasMore) {
            return;
        }

        const node = sentinelRef.current;
        if (!node) {
            return;
        }

        // Framework7 uses a 600px infinite-scroll distance; match it here.
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                loadMoreRef.current();
            }
        }, { rootMargin: '0px 0px 600px 0px' });

        observer.observe(node);
        return () => {
            observer.disconnect();
        };
    }, [calendarMode, loading, hasMore]);

    // Range totals come from the aggregation endpoint (the same source as the
    // desktop list); "All" has no bounded range, so no totals are shown.
    const showRangeTotals = !showAll;

    useEffect(() => {
        if (!showRangeTotals) {
            setRangeTotals({ income: 0, expense: 0 });
            return;
        }

        let cancelled = false;

        void getTransactionAmounts({
            ranges: [{ name: 'range', startTime: range.startTime, endTime: range.endTime }],
            useTransactionTimezone: true,
            tagFilter: tagFilter || undefined,
        })
            .then((result) => {
                if (!cancelled) {
                    setRangeTotals(sumAmounts(result.range?.amounts));
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setRangeTotals({ income: 0, expense: 0 });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [showRangeTotals, range.startTime, range.endTime, tagFilter, refreshKey]);

    // Calendar mode loads one calendar month (bounded, like the original
    // by_month request) so its daily marks honor every active filter.
    useEffect(() => {
        if (!calendarMode) {
            return;
        }

        let cancelled = false;
        setCalendarLoading(true);

        void listTransactionsByMonth({
            year: Number(calendarMonth.label.slice(0, 4)),
            month: Number(calendarMonth.label.slice(5, 7)),
            type: typeFilter === 'all' ? undefined : TYPE_FILTER_VALUES[typeFilter],
            categoryIds: selectedCategoryIds.length > 0 ? selectedCategoryIds : undefined,
            accountIds: accountIds.length > 0 ? accountIds : undefined,
            tagFilter: tagFilter || undefined,
            amountFilter: amountFilter || undefined,
            keyword: keyword || undefined,
            matchMode: keyword ? 0 : undefined,
        })
            .then((result) => {
                if (!cancelled) {
                    setCalendarTransactions(result.items);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setCalendarTransactions([]);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setCalendarLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [calendarMode, calendarMonth.label, typeFilter, keyword, categoryFilterKey, accountFilterKey, amountFilter, tagFilter, refreshKey]);

    useEffect(() => {
        let cancelled = false;
        void Promise.all([listCategories(), listAccounts({ visibleOnly: true })])
            .then(([categoryResult, accountList]) => {
                if (!cancelled) {
                    setCategoryGroups(categoryResult);
                    setAccountTree(accountList);
                }
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, []);

    const groups = useMemo(() => groupTransactionsByDay(transactions), [transactions]);
    const calendarCells = useMemo(
        () => buildCalendarCells(calendarTransactions, calendarMonth),
        [calendarTransactions, calendarMonth],
    );

    function openDetail(transaction: TransactionInfoResponse): void {
        navigate(`/transaction/detail?id=${encodeURIComponent(transaction.id)}&type=${transaction.type}`);
    }

    return (
        <div className="mobile-transactions">
            <MobileNavbarPortal>
                <button
                    type="button"
                    className="mobile-icon-button"
                    aria-label={showSearch ? 'Close search' : 'Search'}
                    onClick={() => {
                        if (showSearch) {
                            setKeywordInput('');
                        }
                        setShowSearch((value) => !value);
                    }}
                >
                    <MdiIcon path={mdiMagnify} size={21} />
                </button>
                <button
                    type="button"
                    className="mobile-icon-button mobile-icon-button--primary"
                    aria-label="Add transaction"
                    onClick={() => {
                        prepareAmountKeyboard();
                        navigate('/transaction/add');
                    }}
                >
                    <MdiIcon path={mdiPlus} size={21} />
                </button>
            </MobileNavbarPortal>

            <div className="mobile-page-header">
                {showSearch && (
                    <div className="mobile-searchbar">
                        <MdiIcon path={mdiMagnify} size={18} />
                        <input
                            autoFocus
                            type="search"
                            placeholder="Search transaction description"
                            value={keywordInput}
                            onChange={(event) => setKeywordInput(event.target.value)}
                        />
                        <button type="button" onClick={() => { setKeywordInput(''); setShowSearch(false); }}>Cancel</button>
                    </div>
                )}

                <MobileSegmented
                    ariaLabel="Transaction view"
                    options={PAGE_TYPES}
                    value={pageType}
                    onChange={setPageType}
                />

                <div className="mobile-range-row">
                    <button type="button" aria-label="Previous period" disabled={showAll || (!customRange && monthIndex === MONTHS.length - 1)} onClick={() => shiftRange(-1)}>
                        <MdiIcon path={mdiChevronLeft} size={22} />
                    </button>
                    <button type="button" className="mobile-range-row__picker" onClick={() => setShowRangeSheet(true)}>
                        {rangeLabel}
                    </button>
                    <button type="button" aria-label="Next period" disabled={showAll || (!customRange && monthIndex === 0)} onClick={() => shiftRange(1)}>
                        <MdiIcon path={mdiChevronRight} size={22} />
                    </button>
                    <span className="mobile-range-row__totals">
                        {showRangeTotals && (
                            <>
                                <span className="text-income">+{formatMoneyNumber(rangeTotals.income)}</span>
                                <span className="text-expense">-{formatMoneyNumber(rangeTotals.expense)}</span>
                            </>
                        )}
                    </span>
                </div>
            </div>

            <div className="mobile-page-content">
                {calendarMode ? (
                    calendarLoading ? (
                        <MobileSkeletonList rows={7} />
                    ) : calendarTransactions.length === 0 ? (
                        <div className="mobile-empty">No transaction data</div>
                    ) : (
                        <div className="mobile-calendar">
                            <div className="mobile-calendar__weekdays">
                                {WEEKDAYS.map((weekday) => <span key={weekday}>{weekday}</span>)}
                            </div>
                            <div className="mobile-calendar__grid">
                                {calendarCells.map((cell) => (
                                    <div key={cell.key} className={cn('mobile-calendar__cell', cell.muted && 'mobile-calendar__cell--muted')}>
                                        <span>{cell.day}</span>
                                        {cell.income > 0 && <small className="text-income">+{formatMoneyNumber(cell.income)}</small>}
                                        {cell.expense > 0 && <small className="text-expense">-{formatMoneyNumber(cell.expense)}</small>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )
                ) : (
                    <>
                        {loading && <MobileSkeletonList rows={7} />}

                        {!loading && transactions.length === 0 && <div className="mobile-empty">No transaction data</div>}

                        {!loading && pageType === 'list' && groups.map((group) => (
                            <MobileListGroup
                                key={group.date}
                                title={
                                    <span className="mobile-group-title">
                                        <span>{formatDayLabel(group.date)}</span>
                                    </span>
                                }
                            >
                                {group.items.map((transaction) => (
                                    <button
                                        key={transaction.id}
                                        type="button"
                                        className="mobile-transaction"
                                        onClick={() => openDetail(transaction)}
                                    >
                                        <span className="mobile-transaction__date">
                                            <span>{formatTransactionDate(transaction).slice(8, 10)}</span>
                                            <small>{formatWeekday(formatTransactionDate(transaction))}</small>
                                        </span>
                                        <span className="mobile-transaction__icon">
                                            <TransactionIcon transaction={transaction} />
                                        </span>
                                        <span className="mobile-transaction__body">
                                            <span className="mobile-transaction__title">
                                                <span>{transaction.category?.name ?? 'Uncategorized'}</span>
                                                <TransactionAmount transaction={transaction} />
                                            </span>
                                            <span className="mobile-transaction__comment">{transaction.comment || 'No description'}</span>
                                            <span className="mobile-transaction__footer">
                                                <span>{formatTransactionTime(transaction)}</span>
                                                <span>·</span>
                                                <span>{transaction.sourceAccount?.name ?? ''}</span>
                                            </span>
                                        </span>
                                    </button>
                                ))}
                            </MobileListGroup>
                        ))}

                        {!loading && pageType === 'gallery' && (
                            <div className="mobile-gallery">
                                {transactions.map((transaction) => (
                                    <button key={transaction.id} type="button" onClick={() => openDetail(transaction)}>
                                        <TransactionIcon transaction={transaction} size={44} />
                                        <span>{transaction.comment || transaction.category?.name || '—'}</span>
                                        <TransactionAmount transaction={transaction} />
                                    </button>
                                ))}
                            </div>
                        )}

                        {!loading && hasMore && (
                            <div ref={sentinelRef} className="mobile-load-more">
                                <button type="button" disabled={loadingMore} onClick={() => { void loadMore(); }}>
                                    {loadingMore ? 'Loading…' : 'Load More'}
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>

            <MobileFixedNav className="mobile-filter-toolbar" ariaLabel="Transaction filters">
                <button type="button" disabled={showAll || (!customRange && monthIndex === MONTHS.length - 1)} onClick={() => shiftRange(-1)} aria-label="Previous period">
                    <MdiIcon path={mdiArrowLeft} size={20} />
                </button>
                <button type="button" className="mobile-filter-toolbar__label" onClick={() => setShowRangeSheet(true)}>
                    {rangeLabel}
                </button>
                <button type="button" disabled={showAll || (!customRange && monthIndex === 0)} onClick={() => shiftRange(1)} aria-label="Next period">
                    <MdiIcon path={mdiArrowRight} size={20} />
                </button>
                <button
                    type="button"
                    className={cn('mobile-filter-toolbar__label', selectedCategoryIds.length > 0 && 'mobile-filter-toolbar__label--active')}
                    onClick={() => setShowCategorySheet(true)}
                >
                    {selectedCategoryIds.length ? `${selectedCategoryIds.length} Categories` : 'Category'}
                </button>
                <button
                    type="button"
                    className={cn('mobile-filter-toolbar__label', accountIds.length > 0 && 'mobile-filter-toolbar__label--active')}
                    onClick={() => setShowAccountSelector(true)}
                >
                    {accountIds.length ? `${accountIds.length} Accounts` : 'Account'}
                </button>
                <Menu
                    portal
                    align="end"
                    panelClassName="mobile-action-panel"
                    trigger={({ toggle }) => (
                        <button type="button" aria-label="More filters" onClick={toggle}>
                            <MdiIcon path={mdiDotsVertical} size={20} />
                        </button>
                    )}
                >
                    {(close) => (
                        <>
                            <div className="mobile-action-panel__heading">Type</div>
                            {TYPE_FILTERS.map((filter) => (
                                <button
                                    key={filter.value}
                                    type="button"
                                    className={cn('folio-menu__item', typeFilter === filter.value && 'folio-menu__item--active')}
                                    onClick={() => { setTypeFilter(filter.value); close(); }}
                                >
                                    <span className="flex w-5 shrink-0 justify-center">
                                        {typeFilter === filter.value && <MdiIcon path={mdiCheck} size={16} />}
                                    </span>
                                    {filter.label}
                                </button>
                            ))}
                            <div className="mobile-action-panel__divider" />
                            <div className="mobile-action-panel__heading">Amount</div>
                            <button
                                type="button"
                                className={cn('folio-menu__item', amountFilter && 'folio-menu__item--active')}
                                onClick={() => {
                                    close();
                                    navigate(`/transaction/filter/amount?value=${encodeURIComponent(amountFilter)}&returnTo=${encodeURIComponent(location.search)}`);
                                }}
                            >
                                <span className="flex w-5 shrink-0 justify-center">
                                    {amountFilter && <MdiIcon path={mdiCheck} size={16} />}
                                </span>
                                {amountFilter ? formatAmountFilterLabel(amountFilter) : 'All Amounts'}
                            </button>
                            <button
                                type="button"
                                className={cn('folio-menu__item', tagFilter && 'folio-menu__item--active')}
                                onClick={() => {
                                    close();
                                    navigate(`/transaction/filter/tag?tagFilter=${encodeURIComponent(tagFilter)}&returnTo=${encodeURIComponent(location.search)}`);
                                }}
                            >
                                <span className="flex w-5 shrink-0 justify-center">
                                    {tagFilter && <MdiIcon path={mdiCheck} size={16} />}
                                </span>
                                {tagFilter ? 'Filtered Tags' : 'All Tags'}
                            </button>
                            <div className="mobile-action-panel__divider" />
                            <button type="button" className="folio-menu__item" onClick={() => { setShowRangeSheet(true); close(); }}>Select Date Range</button>
                            <button type="button" className="folio-menu__item" onClick={() => { setShowDateRangeSheet(true); close(); }}>Custom Date Range</button>
                            <button type="button" className="folio-menu__item" onClick={() => { setShowCategorySheet(true); close(); }}>Select Category</button>
                            <button type="button" className="folio-menu__item" onClick={() => { setShowAccountSelector(true); close(); }}>Select Account</button>
                            {(customRange || showAll) && (
                                <button type="button" className="folio-menu__item" onClick={() => { setCustomRange(null); setShowAll(false); close(); }}>Reset To Month</button>
                            )}
                        </>
                    )}
                </Menu>
            </MobileFixedNav>

            <ListItemSelectionSheet
                show={showRangeSheet}
                onClose={() => setShowRangeSheet(false)}
                value={selectedRangeKey}
                onConfirm={(value) => selectRange(String(value))}
                items={rangeItems}
                valueType="item"
                keyField="key"
                valueField="key"
                titleField="title"
            />

            <DateRangeSelectionSheet
                show={showDateRangeSheet}
                onClose={() => setShowDateRangeSheet(false)}
                minTime={range.startTime}
                maxTime={range.endTime}
                firstDayOfWeek={1}
                onConfirm={(startTime, endTime) => {
                    setShowAll(false);
                    setCustomRange({ startTime, endTime });
                    setShowDateRangeSheet(false);
                }}
            />

            <MobileAccountSelector
                show={showAccountSelector}
                onClose={() => setShowAccountSelector(false)}
                accounts={accountTree}
                selectedIds={accountIds}
                onSelect={setAccountIds}
            />

            <MobileCategorySelector
                show={showCategorySheet}
                onClose={() => setShowCategorySheet(false)}
                categories={categoryGroups}
                selectedIds={selectedCategoryIds}
                onSelect={setSelectedCategoryIds}
            />
        </div>
    );
}

function formatMoneyNumber(cents: number): string {
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(centsToNumber(cents));
}

function useDebouncedValue<T>(value: T, delay: number): T {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebounced(value), delay);
        return () => {
            window.clearTimeout(timer);
        };
    }, [value, delay]);

    return debounced;
}

function formatWeekday(date: string): string {
    const parsed = new Date(`${date}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? '' : WEEKDAYS[(parsed.getDay() + 6) % 7];
}
