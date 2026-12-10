import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import moment from 'moment';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { PageLayout } from '@/components/desktop/page-layout';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import { getTransactionAmounts, getTransactionDailyAmounts, listTransactions } from '@/api/transactions';
import { listTemplates, TEMPLATE_TYPE_NORMAL } from '@/api/templates';
import type { TransactionTemplateInfoResponse } from '@/api/types';
import { ImportTransactionDialog } from '@/features/transactions/import-transaction-dialog';
import type { TransactionInfoResponse } from '@/api/types';
import { ItemIcon, normalizeCssColor } from '@/components/base/item-icon';
import {
    mdiCalendarRangeOutline,
    mdiChevronDown,
    mdiChevronLeft,
    mdiChevronRight,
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
    getTransactionDisplayAmount,
    getTransactionViewType,
    groupTransactionsByDay,
    TRANSACTION_TYPE_EXPENSE,
    TRANSACTION_TYPE_INCOME,
    TRANSACTION_TYPE_MODIFY_BALANCE,
    TRANSACTION_TYPE_TRANSFER,
} from '@/features/transactions/transaction-utils';
import { countCents, formatMoney } from '@/shared/lib/money';
import { sumAmounts } from '@/features/overview/overview-data';
import { useAppPreferences } from '@/lib/app-preferences';
import {
    isDataExportingEnabled,
    isDataImportingEnabled,
    isTransactionFromAIImageRecognitionEnabled,
    isTransactionFromAITextRecognitionEnabled,
} from '@/lib/server_settings';
import { TransactionsTable } from '@/features/transactions/transactions-table';
import { AddTransactionDialog } from '@/features/transactions/add-transaction-dialog';
import { DateRangeSelectionSheet } from '@/features/mobile/sheets/date-sheets';
import { useTransactionsStore } from '@/stores/transactions';
import { exportData } from '@/api/settings';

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

const TYPE_FILTER_VALUES: Record<Exclude<TypeFilter, 'all'>, number> = {
    'modify-balance': TRANSACTION_TYPE_MODIFY_BALANCE,
    income: TRANSACTION_TYPE_INCOME,
    expense: TRANSACTION_TYPE_EXPENSE,
    transfer: TRANSACTION_TYPE_TRANSFER,
};

function typeFilterFromQuery(value: string | null): TypeFilter {
    if (value === String(TRANSACTION_TYPE_INCOME)) {
        return 'income';
    }
    if (value === String(TRANSACTION_TYPE_EXPENSE)) {
        return 'expense';
    }
    if (value === String(TRANSACTION_TYPE_TRANSFER)) {
        return 'transfer';
    }
    if (value === String(TRANSACTION_TYPE_MODIFY_BALANCE)) {
        return 'modify-balance';
    }
    return 'all';
}

const PER_PAGE_OPTIONS = [5, 10, 15, 20, 25, 30, 50];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_COUNT = 12;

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
            startTime: Math.floor(new Date(year, month, 1).getTime() / 1000),
            endTime: Math.floor(new Date(year, month + 1, 1).getTime() / 1000) - 1,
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

function buildCalendarCells(marks: Map<number, { income: boolean; expense: boolean }>, month: MonthOption): CalendarCell[] {
    const [year, monthNumber] = month.start.split('-').map(Number);
    const firstOffset = (new Date(year, monthNumber - 1, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, monthNumber, 0).getDate();
    const previousMonthDays = new Date(year, monthNumber - 1, 0).getDate();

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

function buildPaginationItems(current: number, total: number): Array<number | 'ellipsis'> {
    if (total <= 8) {
        return Array.from({ length: total }, (_, index) => index + 1);
    }

    const start = Math.max(2, current - 2);
    const end = Math.min(total - 1, Math.max(current + 2, 6));
    const items: Array<number | 'ellipsis'> = [1];

    if (start > 2) {
        items.push('ellipsis');
    }
    for (let page = start; page <= end; page += 1) {
        items.push(page);
    }
    if (end < total - 1) {
        items.push('ellipsis');
    }
    items.push(total);

    return items;
}

export function TransactionListPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [preferences, updatePreferences] = useAppPreferences();
    const [pageType, setPageType] = useState<PageType>('list');
    const [typeFilter, setTypeFilter] = useState<TypeFilter>(() => typeFilterFromQuery(searchParams.get('type')));
    const [perPage, setPerPage] = useState(() => {
        const value = Number.parseInt(preferences.transactionsPerPage, 10);
        return Number.isFinite(value) && value > 0 ? value : 15;
    });
    const [monthIndex, setMonthIndex] = useState(0);
    const [showAll, setShowAll] = useState(false);
    const [showCustomDateDialog, setShowCustomDateDialog] = useState(false);
    const [page, setPage] = useState(1);
    const [keyword, setKeyword] = useState('');
    const [appliedKeyword, setAppliedKeyword] = useState('');
    const [transactions, setTransactions] = useState<TransactionInfoResponse[]>([]);
    const [totalCount, setTotalCount] = useState(0);
    const [rangeTotals, setRangeTotals] = useState({ income: 0, expense: 0 });
    const [selectedTransaction, setSelectedTransaction] = useState<TransactionInfoResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showImportDialog, setShowImportDialog] = useState(false);
    const [templateId, setTemplateId] = useState<string | null>(null);
    const [templates, setTemplates] = useState<TransactionTemplateInfoResponse[]>([]);

    const openAddDialog = useTransactionsStore((state) => state.openAddDialog);
    const refreshKey = useTransactionsStore((state) => state.refreshKey);

    useEffect(() => {
        let cancelled = false;
        void listTemplates(TEMPLATE_TYPE_NORMAL).then((items) => {
            if (!cancelled) {
                setTemplates(items);
            }
        }).catch(() => {
            // Template menu stays empty when templates cannot be loaded.
        });
        return () => {
            cancelled = true;
        };
    }, [refreshKey]);

    const month = MONTHS[monthIndex];
    const accountFilterIds = useMemo(
        () => (searchParams.get('accountIds') ?? '').split(',').filter(Boolean),
        [searchParams],
    );
    const categoryFilterIds = useMemo(
        () => (searchParams.get('categoryIds') ?? '').split(',').filter(Boolean),
        [searchParams],
    );
    const customStartTime = Number(searchParams.get('minTime') ?? 0);
    const customEndTime = Number(searchParams.get('maxTime') ?? 0);
    const hasCustomRange = Number.isFinite(customStartTime) && Number.isFinite(customEndTime)
        && customStartTime > 0 && customEndTime >= customStartTime;

    const [customRange, setCustomRange] = useState<{ startTime: number; endTime: number } | null>(
        () => (hasCustomRange ? { startTime: customStartTime, endTime: customEndTime } : null),
    );

    useEffect(() => {
        setTypeFilter(typeFilterFromQuery(searchParams.get('type')));
        setCustomRange(hasCustomRange ? { startTime: customStartTime, endTime: customEndTime } : null);
        if (hasCustomRange) {
            setShowAll(false);
        }
    }, [searchParams, hasCustomRange, customStartTime, customEndTime]);

    const rangeStartTime = customRange ? customRange.startTime : showAll ? 0 : month.startTime;
    const rangeEndTime = customRange ? customRange.endTime : showAll ? 0 : month.endTime;
    const accountNames = useMemo(() => {
        const names = new Map<string, string>();
        transactions.forEach((transaction) => {
            if (transaction.sourceAccount) {
                names.set(transaction.sourceAccount.id, transaction.sourceAccount.name);
            }
            if (transaction.destinationAccount) {
                names.set(transaction.destinationAccount.id, transaction.destinationAccount.name);
            }
        });
        return names;
    }, [transactions]);

    async function exportAll(format: 'csv' | 'tsv'): Promise<void> {
        try {
            const blob = await exportData(format);
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `folio-transactions-${moment().format('YYYYMMDD')}.${format}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            showSnackbarMessage('Data exported');
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to export data');
        }
    }

    // The original (Vue) list page always requests one page at a time from
    // v1/transactions/list.json. Fetching everything through list/all.json for
    // the "All" range downloads the whole history and times out on large data.
    const accountFilterKey = accountFilterIds.join(',');
    const categoryFilterKey = categoryFilterIds.join(',');
    const minTime = rangeStartTime > 0 ? rangeStartTime * 1000 : 0;
    const maxTime = rangeEndTime > 0 ? rangeEndTime * 1000 + 999 : 0;

    useEffect(() => {
        setPage(1);
    }, [minTime, maxTime, typeFilter, appliedKeyword, accountFilterKey, categoryFilterKey, perPage]);

    useEffect(() => {
        let cancelled = false;

        async function load(): Promise<void> {
            setLoading(true);
            setError('');

            try {
                const result = await listTransactions({
                    maxTime,
                    minTime,
                    count: perPage,
                    page,
                    withCount: page <= 1,
                    withPictures: true,
                    type: typeFilter === 'all' ? undefined : TYPE_FILTER_VALUES[typeFilter],
                    accountIds: accountFilterIds.length > 0 ? accountFilterIds : undefined,
                    categoryIds: categoryFilterIds.length > 0 ? categoryFilterIds : undefined,
                    keyword: appliedKeyword.trim() || undefined,
                    matchMode: 0,
                });
                if (!cancelled) {
                    setTransactions(result.items);
                    if (page <= 1) {
                        setTotalCount(typeof result.totalCount === 'number' ? result.totalCount : result.items.length);
                    }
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
    }, [minTime, maxTime, typeFilter, appliedKeyword, accountFilterKey, categoryFilterKey, perPage, page, refreshKey]);

    // Range-wide totals come from the aggregation endpoint, as in the original
    // monthly totals. They only apply to bounded ranges ("All" shows none).
    useEffect(() => {
        if (showAll) {
            setRangeTotals({ income: 0, expense: 0 });
            return;
        }

        let cancelled = false;

        getTransactionAmounts({
            ranges: [{ name: 'range', startTime: rangeStartTime, endTime: rangeEndTime }],
            useTransactionTimezone: true,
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
    }, [rangeStartTime, rangeEndTime, showAll, refreshKey]);

    const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
    const currentPage = Math.min(page, totalPages);

    useEffect(() => {
        if (page > totalPages) {
            setPage(totalPages);
        }
    }, [page, totalPages]);

    const shiftRange = (delta: number) => {
        if (showAll) {
            return;
        }

        if (customRange) {
            const span = customRange.endTime - customRange.startTime;
            setCustomRange({
                startTime: customRange.startTime + span * delta,
                endTime: customRange.endTime + span * delta,
            });
            setPage(1);
            return;
        }

        setMonthIndex((index) => Math.min(MONTHS.length - 1, Math.max(0, index + delta)));
        setPage(1);
    };

    const canShiftBackward = !showAll && (customRange !== null || monthIndex < MONTHS.length - 1);
    const canShiftForward = !showAll && (customRange !== null || monthIndex > 0);

    const rangeLabel = showAll && !customRange
        ? 'All'
        : `${moment.unix(rangeStartTime).format('YYYY-MM-DD')} - ${moment.unix(rangeEndTime).format('YYYY-MM-DD')}`;

    const calendarMonth = useMemo<MonthOption>(() => {
        if (!customRange && !showAll) {
            return month;
        }

        const base = moment.unix(customRange ? customRange.startTime : moment().unix());
        const year = base.year();
        const monthNumber = base.month();
        const pad = (value: number) => String(value).padStart(2, '0');

        return {
            label: base.format('MMMM YYYY'),
            start: `${year}-${pad(monthNumber + 1)}-01`,
            end: `${year}-${pad(monthNumber + 1)}-${pad(new Date(year, monthNumber + 1, 0).getDate())}`,
            startTime: base.clone().startOf('month').unix(),
            endTime: base.clone().startOf('month').add(1, 'month').unix() - 1,
        };
    }, [customRange, showAll, month]);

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

            {pageType !== 'calendar' && (
                <div className="mb-3">
                    <span className="folio-nav-label mb-1 block text-body-medium">Transactions Per Page</span>
                    <select
                        className="folio-select"
                        value={perPage}
                        onChange={(event) => {
                            setPerPage(Number(event.target.value));
                            updatePreferences({ transactionsPerPage: event.target.value });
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
            )}

            <hr className="folio-divider" />

            <li className="nav-link">
                <a
                    href="#"
                    className={cn(showAll && !customRange && 'router-link-exact-active')}
                    aria-current={showAll && !customRange ? 'page' : undefined}
                    onClick={(event) => {
                        event.preventDefault();
                        setShowAll(true);
                        setCustomRange(null);
                        setPage(1);
                    }}
                >
                    <span className="nav-item-title text-truncate">All</span>
                </a>
            </li>

            {MONTHS.map((option, index) => (
                <li key={option.label} className="nav-link">
                    <a
                        href="#"
                        className={cn(!showAll && !customRange && index === monthIndex && 'router-link-exact-active')}
                        aria-current={!showAll && !customRange && index === monthIndex ? 'page' : undefined}
                        onClick={(event) => {
                            event.preventDefault();
                            setShowAll(false);
                            setCustomRange(null);
                            setMonthIndex(index);
                            setPage(1);
                        }}
                    >
                        <span className="nav-item-title text-truncate">{option.label}</span>
                    </a>
                </li>
            ))}

            <li className="nav-link">
                <a
                    href="#"
                    className={cn(customRange && 'router-link-exact-active')}
                    aria-current={customRange ? 'page' : undefined}
                    onClick={(event) => {
                        event.preventDefault();
                        setShowCustomDateDialog(true);
                    }}
                >
                    <span className="nav-item-title text-truncate">Custom Date</span>
                </a>
            </li>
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
                                    <button
                                        type="button"
                                        className="folio-menu__item"
                                        onClick={() => {
                                            close();
                                            setShowImportDialog(true);
                                        }}
                                    >
                                        <MdiIcon path={mdiUploadOutline} size={18} /> Batch Import
                                    </button>
                                    {isTransactionFromAITextRecognitionEnabled() && (
                                        <button
                                            type="button"
                                            className="folio-menu__item"
                                            onClick={() => {
                                                close();
                                                showSnackbarMessage('AI text recognition is not available in this build');
                                            }}
                                        >
                                            <MdiIcon path={mdiTextRecognition} size={18} /> AI Clipboard Text Recognition
                                        </button>
                                    )}
                                    {isTransactionFromAIImageRecognitionEnabled() && (
                                        <button
                                            type="button"
                                            className="folio-menu__item"
                                            onClick={() => {
                                                close();
                                                showSnackbarMessage('AI image recognition is not available in this build');
                                            }}
                                        >
                                            <MdiIcon path={mdiImageMultipleOutline} size={18} /> AI Image Recognition
                                        </button>
                                    )}
                                    {templates.length > 0 && <hr className="folio-divider my-1" />}
                                    {templates.map((template) => (
                                        <button
                                            key={template.id}
                                            type="button"
                                            className="folio-menu__item"
                                            onClick={() => {
                                                close();
                                                setTemplateId(template.id);
                                            }}
                                        >
                                            <MdiIcon path={mdiFileDocumentOutline} size={18} /> {template.name}
                                        </button>
                                    ))}
                                </>
                            )}
                        </Menu>
                    </div>

                    {isDataImportingEnabled() && (
                        <button
                            type="button"
                            className="folio-btn ms-2"
                            onClick={() => setShowImportDialog(true)}
                        >
                            <MdiIcon path={mdiUploadOutline} size={18} /> Import
                        </button>
                    )}
                    {isDataExportingEnabled() && (
                        <Menu
                            align="end"
                            trigger={({ toggle }) => (
                                <button
                                    type="button"
                                    className="folio-btn ms-1"
                                    disabled={transactions.length === 0}
                                    onClick={toggle}
                                >
                                    <MdiIcon path={mdiDownloadOutline} size={18} /> Export <MdiIcon path={mdiChevronDown} size={14} />
                                </button>
                            )}
                        >
                            {(close) => (
                                <>
                                    <button
                                        type="button"
                                        className="folio-menu__item"
                                        onClick={() => {
                                            close();
                                            void exportAll('csv');
                                        }}
                                    >
                                        Export to CSV (Comma-separated values) File
                                    </button>
                                    <button
                                        type="button"
                                        className="folio-menu__item"
                                        onClick={() => {
                                            close();
                                            void exportAll('tsv');
                                        }}
                                    >
                                        Export to TSV (Tab-separated values) File
                                    </button>
                                </>
                            )}
                        </Menu>
                    )}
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
                </div>

                <div className="transaction-list-datetime-range flex items-center gap-3 px-[18px] pb-3" style={{ flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className="folio-btn folio-btn--icon"
                        aria-label="Previous period"
                        onClick={() => shiftRange(-1)}
                        disabled={!canShiftBackward}
                    >
                        <MdiIcon path={mdiChevronLeft} size={22} />
                    </button>
                    <span className="text-body-medium text-medium-emphasis">
                        {rangeLabel}
                    </span>
                    <button
                        type="button"
                        className="folio-btn folio-btn--icon"
                        aria-label="Next period"
                        onClick={() => shiftRange(1)}
                        disabled={!canShiftForward}
                    >
                        <MdiIcon path={mdiChevronRight} size={22} />
                    </button>

                    {accountFilterIds.length > 0 && (
                        <button
                            type="button"
                            className="folio-chip"
                            title="Clear account filter"
                            onClick={() => navigate('/transaction/list')}
                        >
                            Account: {accountFilterIds.map((id) => accountNames.get(id) ?? id).join(', ')} ×
                        </button>
                    )}

                    {!showAll && (
                        <div className="ms-auto flex items-center gap-4 text-body-medium">
                            <span>
                                Total Income{' '}
                                <span className="text-income font-weight-bold">{formatMoney(rangeTotals.income)}</span>
                            </span>
                            <span>
                                Total Expense{' '}
                                <span className="text-expense font-weight-bold">{formatMoney(rangeTotals.expense)}</span>
                            </span>
                        </div>
                    )}
                </div>

                {loading && (
                    <div className="px-[18px] pb-4 text-center text-medium-emphasis text-body-medium">Loading…</div>
                )}

                {!loading && error && (
                    <div className="px-[18px] pb-4 text-center text-red-500 text-body-medium">{error}</div>
                )}

                {!error && pageType === 'list' && (
                    <TransactionsTable
                        transactions={transactions}
                        loading={loading}
                        categoryFilterDisabled={typeFilter === 'modify-balance'}
                        onSelect={setSelectedTransaction}
                    />
                )}

                {!loading && !error && pageType === 'gallery' && <GalleryView transactions={transactions} />}

                {!loading && !error && pageType === 'calendar' && <CalendarView month={calendarMonth} />}

                {!loading && !error && totalPages > 1 && (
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
                        {buildPaginationItems(currentPage, totalPages).map((item, index) =>
                            item === 'ellipsis' ? (
                                <span key={`ellipsis-${index}`} className="folio-pagination__ellipsis" aria-hidden="true">
                                    …
                                </span>
                            ) : (
                                <button
                                    key={item}
                                    type="button"
                                    className={cn('folio-btn folio-btn--icon', currentPage === item && 'folio-btn--tonal')}
                                    aria-label={`Page ${item}`}
                                    aria-current={currentPage === item ? 'page' : undefined}
                                    onClick={() => setPage(item)}
                                >
                                    {item.toLocaleString('en-US')}
                                </button>
                            ),
                        )}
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
            {templateId && (
                <AddTransactionDialog
                    key={templateId}
                    templateId={templateId}
                    onClose={() => setTemplateId(null)}
                />
            )}
            <DateRangeSelectionSheet
                show={showCustomDateDialog}
                onClose={() => setShowCustomDateDialog(false)}
                minTime={rangeStartTime}
                maxTime={rangeEndTime}
                title="Custom Date Range"
                firstDayOfWeek={1}
                onConfirm={(startTime, endTime) => {
                    setShowAll(false);
                    setCustomRange({ startTime, endTime });
                    setShowCustomDateDialog(false);
                    setPage(1);
                }}
            />
            <ImportTransactionDialog
                show={showImportDialog}
                onClose={() => setShowImportDialog(false)}
                onImported={() => useTransactionsStore.getState().requestRefresh()}
            />
            {selectedTransaction && (
                <AddTransactionDialog
                    key={selectedTransaction.id}
                    editingTransaction={selectedTransaction}
                    initialViewMode="view"
                    onClose={() => setSelectedTransaction(null)}
                />
            )}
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
                            const color = normalizeCssColor(transaction.category?.color);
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
                                                ? `${color}1f`
                                                : 'rgba(120,120,120,0.12)',
                                            color,
                                        }}
                                    >
                                        <ItemIcon
                                            type="category"
                                            iconType={transaction.category?.iconType}
                                            iconId={transaction.category?.icon ?? '1'}
                                            color={color}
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

function CalendarView({ month }: { month: MonthOption }) {
    const [marks, setMarks] = useState<Map<number, { income: boolean; expense: boolean }>>(() => new Map());

    useEffect(() => {
        let cancelled = false;

        getTransactionDailyAmounts({
            startTime: month.startTime,
            endTime: month.endTime,
            useTransactionTimezone: true,
        })
            .then((items) => {
                if (cancelled) {
                    return;
                }

                const next = new Map<number, { income: boolean; expense: boolean }>();

                for (const item of items) {
                    const day = Number.parseInt(item.date.slice(8, 10), 10);

                    if (!Number.isInteger(day) || day < 1 || day > 31) {
                        continue;
                    }

                    const income = item.amounts.some((amount) => countCents(amount.incomeAmount) !== 0);
                    const expense = item.amounts.some((amount) => countCents(amount.expenseAmount) !== 0);

                    if (income || expense) {
                        next.set(day, { income, expense });
                    }
                }

                setMarks(next);
            })
            .catch(() => {
                if (!cancelled) {
                    setMarks(new Map());
                }
            });

        return () => {
            cancelled = true;
        };
    }, [month.startTime, month.endTime]);

    const cells = useMemo(() => buildCalendarCells(marks, month), [marks, month]);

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
