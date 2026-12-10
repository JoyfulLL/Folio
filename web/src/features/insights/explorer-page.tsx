import { createClientSessionId } from '@/shared/lib/id';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import moment from 'moment';
import { MdiIcon } from '@/app/mdi-icon';
import { EChart } from '@/shared/components/echart';
import { Menu } from '@/shared/components/menu';
import { PageLayout } from '@/components/desktop/page-layout';
import { PeriodSwitcher } from '@/components/desktop/period-switcher';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { useThemeStore } from '@/stores/theme';
import { cn } from '@/shared/lib/utils';
import { formatMoney } from '@/shared/lib/money';
import {
    mdiContentSaveOutline,
    mdiDeleteOutline,
    mdiDotsVertical,
    mdiEyeOffOutline,
    mdiEyeOutline,
    mdiPencilOutline,
    mdiRefresh,
} from '@mdi/js';
import {
    DATA_TYPES,
    EXPLORER_DATE_RANGES,
    statisticsRangeFor,
    useStatisticsData,
    type AnalysisType,
    type ChartDataTypeOption,
} from '@/features/statistics/statistics-data';
import { listAllTransactions } from '@/api/transactions';
import type { TransactionInfoResponse } from '@/api/types';
import {
    addExplorer,
    deleteExplorer,
    getExplorer,
    hideExplorer,
    listExplorers,
    modifyExplorer,
    type InsightsExplorerFilterData,
    type InsightsExplorerInfoResponse,
    type InsightsExplorerQuery,
} from '@/api/insights';
import { matchesAnyQuery, matchesQuery } from './explorer-query';

type ExplorerTab = 'query' | 'table' | 'chart';
type TransactionType = 'expense' | 'income';
type ChartType = 'pie' | 'donut' | 'bar' | 'line' | 'area';
type CategoryDimension = 'query' | 'dateTimeByYearMonth' | 'category' | 'account';
type SortingType = 0 | 1 | 2;

const TABS: Array<{ value: ExplorerTab; label: string }> = [
    { value: 'query', label: 'Query' },
    { value: 'table', label: 'Data Table' },
    { value: 'chart', label: 'Chart' },
];

const CHART_TYPES: Array<{ value: ChartType; label: string }> = [
    { value: 'pie', label: 'Pie Chart' },
    { value: 'donut', label: 'Donut Chart' },
    { value: 'bar', label: 'Bar Chart' },
    { value: 'line', label: 'Line Chart' },
    { value: 'area', label: 'Area Chart' },
];

const CATEGORY_DIMENSIONS: Array<{ value: CategoryDimension; label: string }> = [
    { value: 'query', label: 'Query' },
    { value: 'dateTimeByYearMonth', label: 'Date by Year/Month' },
    { value: 'category', label: 'Category' },
    { value: 'account', label: 'Account' },
];

const SORT_OPTIONS: Array<{ value: SortingType; label: string }> = [
    { value: 0, label: 'Value' },
    { value: 1, label: 'Name' },
    { value: 2, label: 'Display Order' },
];

const SERIES_OPTIONS = [{ value: 'none', label: 'None' }];
const VALUE_METRICS = [{ value: 'sourceAmountSum', label: 'Sum Amount' }];
const LEGEND_COLORS = ['#e07a3f', '#3ba191', '#7b6cf6', '#d95f7b', '#4a90d9', '#d4a72c'];

function defaultQueries(transactionType: TransactionType): InsightsExplorerQuery[] {
    return [{
        id: 'default',
        name: 'Query #1',
        conditions: [{
            relation: 'first',
            condition: {
                field: 'transactionType',
                operator: 'in',
                value: [transactionType === 'expense' ? 3 : 2],
            },
        }],
    }];
}

function useChartTheme() {
    const mode = useThemeStore((state) => state.mode);
    return useMemo(() => {
        const dark =
            mode === 'dark' ||
            (mode === 'system' &&
                typeof window !== 'undefined' &&
                window.matchMedia('(prefers-color-scheme: dark)').matches);
        return {
            text: dark ? '#d8cec5' : '#5c534a',
            muted: dark ? 'rgba(216, 206, 197, 0.65)' : 'rgba(92, 83, 74, 0.6)',
            line: dark ? 'rgba(236, 226, 217, 0.12)' : 'rgba(54, 47, 42, 0.08)',
            tooltipBg: dark ? '#2b2825' : '#ffffff',
            tooltipText: dark ? '#ece2d9' : '#36302a',
            surface: dark ? '#26231f' : '#ffffff',
        };
    }, [mode]);
}

function formatAxisValue(value: number): string {
    return value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : `${Math.round(value / 1000)}k`;
}

interface ExplorerChartRow {
    key: string;
    label: string;
    value: number;
    color?: string;
}

export function InsightsExplorerPage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const explorationId = searchParams.get('id');
    const tabFromUrl = searchParams.get('tab');
    const [activeTab, setActiveTab] = useState<ExplorerTab>(
        tabFromUrl === 'query' || tabFromUrl === 'table' || tabFromUrl === 'chart' ? tabFromUrl : 'chart',
    );
    const [transactionType, setTransactionType] = useState<TransactionType>('expense');
    const [dateRange, setDateRange] = useState<string>('This month');
    const [customRange, setCustomRange] = useState({ start: moment().startOf('month').format('YYYY-MM-DD'), end: moment().format('YYYY-MM-DD') });
    const [chartType, setChartType] = useState<ChartType>('pie');
    const [categoryDimension, setCategoryDimension] = useState<CategoryDimension>('query');
    const [valueMetric, setValueMetric] = useState('sourceAmountSum');
    const [chartSortingType, setChartSortingType] = useState<SortingType>(0);
    const [queries, setQueries] = useState<InsightsExplorerQuery[]>(() => defaultQueries('expense'));
    const [explorations, setExplorations] = useState<InsightsExplorerInfoResponse[]>([]);
    const [saved, setSaved] = useState<InsightsExplorerInfoResponse | null>(null);
    const [listLoading, setListLoading] = useState(true);
    const [allTransactions, setAllTransactions] = useState<TransactionInfoResponse[]>([]);
    const [tableLoading, setTableLoading] = useState(false);
    const [dataLoadKey, setDataLoadKey] = useState(0);
    const theme = useChartTheme();

    const refreshList = useCallback(() => {
        setListLoading(true);
        listExplorers()
            .then(setExplorations)
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load explorations'))
            .finally(() => setListLoading(false));
    }, []);

    const applyExplorer = useCallback((explorer: InsightsExplorerInfoResponse) => {
        setSaved(explorer);
        const data = explorer.data;
        const state = (() => {
            try {
                return JSON.parse(data?.customChartScript ?? '{}') as Record<string, unknown>;
            } catch {
                return {};
            }
        })();

        if (data?.queries && data.queries.length > 0) {
            setQueries(data.queries);
        }
        if (state.transactionType === 'expense' || state.transactionType === 'income') {
            setTransactionType(state.transactionType);
        }
        if (typeof state.dateRange === 'string' && (EXPLORER_DATE_RANGES as readonly string[]).includes(state.dateRange)) {
            setDateRange(state.dateRange);
        }
        if (typeof state.chartType === 'string' && CHART_TYPES.some((option) => option.value === state.chartType)) {
            setChartType(state.chartType as ChartType);
        }
        if (typeof state.categoryDimension === 'string' && CATEGORY_DIMENSIONS.some((option) => option.value === state.categoryDimension)) {
            setCategoryDimension(state.categoryDimension as CategoryDimension);
        }
        if (typeof state.valueMetric === 'string') {
            setValueMetric(state.valueMetric);
        }
        if (typeof state.chartSortingType === 'number') {
            setChartSortingType(state.chartSortingType as SortingType);
        }
        if (typeof state.customStart === 'string' && typeof state.customEnd === 'string') {
            setCustomRange({ start: state.customStart, end: state.customEnd });
        }
    }, []);

    useEffect(() => {
        refreshList();
    }, [refreshList]);

    useEffect(() => {
        if (!explorationId) {
            setSaved(null);
            return;
        }

        let cancelled = false;
        getExplorer(explorationId)
            .then((explorer) => {
                if (!cancelled) {
                    applyExplorer(explorer);
                }
            })
            .catch((error: unknown) => {
                showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load exploration');
            });

        return () => {
            cancelled = true;
        };
    }, [explorationId, applyExplorer]);

    const isTrend = chartType === 'line' || chartType === 'area' || categoryDimension === 'dateTimeByYearMonth';
    const analysisType: AnalysisType = isTrend ? 'trend' : 'categorical';
    const dataType: ChartDataTypeOption | undefined = useMemo(() => {
        const id = isTrend ? `trend-${transactionType}-by-primary-category` : `${transactionType}-by-primary-category`;
        return DATA_TYPES.find((type) => type.id === id);
    }, [isTrend, transactionType]);

    const { loading, reload } = useStatisticsData(
        dataType,
        analysisType,
        dateRange,
        customRange,
    );

    useEffect(() => {
        if (activeTab === 'query') {
            return;
        }

        let cancelled = false;
        setTableLoading(true);
        const { start, end } = statisticsRangeFor(dateRange, customRange);
        listAllTransactions({ startTime: start.unix(), endTime: end.unix() })
            .then((items) => {
                if (!cancelled) {
                    setAllTransactions(items);
                }
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load transactions');
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setTableLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [activeTab, dateRange, customRange, transactionType, dataLoadKey]);

    const matchedTransactions = useMemo(
        () => allTransactions.filter((transaction) => matchesAnyQuery(transaction, queries)),
        [allTransactions, queries],
    );

    const chartRows = useMemo<ExplorerChartRow[]>(() => {
        const grouped = new Map<string, { label: string; value: number }>();

        for (const transaction of matchedTransactions) {
            let key: string;
            let label: string;

            if (categoryDimension === 'query') {
                const index = queries.findIndex((query) => matchesQuery(transaction, query));
                key = queries[index]?.id ?? 'unmatched';
                label = queries[index]?.name ?? `Query #${Math.max(1, index + 1)}`;
            } else if (categoryDimension === 'category') {
                key = transaction.categoryId;
                label = transaction.category?.name ?? key;
            } else if (categoryDimension === 'account') {
                key = transaction.sourceAccountId;
                label = transaction.sourceAccount?.name ?? key;
            } else {
                key = moment.unix(transaction.time).utcOffset(transaction.utcOffset / 60).format('YYYY-MM');
                label = key;
            }

            const amount = Number(transaction.sourceAmount);
            const current = grouped.get(key) ?? { label, value: 0 };
            grouped.set(key, { label, value: current.value + (Number.isFinite(amount) ? amount : 0) });
        }

        const source: ExplorerChartRow[] = Array.from(grouped.entries()).map(([key, item], index) => ({
            key,
            label: key === 'unmatched' ? 'Unmatched' : item.label,
            value: item.value,
            color: LEGEND_COLORS[index % LEGEND_COLORS.length],
        }));

        if (chartSortingType === 1) {
            return [...source].sort((left, right) => left.label.localeCompare(right.label));
        }
        if (chartSortingType === 0) {
            return [...source].sort((left, right) => right.value - left.value);
        }
        return source;
    }, [matchedTransactions, categoryDimension, queries, chartSortingType]);

    const total = chartRows.reduce((sum, row) => sum + row.value, 0);

    const option = useMemo(() => {
        if (chartType === 'pie' || chartType === 'donut') {
            return {
                backgroundColor: 'transparent',
                color: chartRows.map((row) => row.color ?? LEGEND_COLORS[0]),
                tooltip: {
                    trigger: 'item',
                    backgroundColor: theme.tooltipBg,
                    borderColor: theme.line,
                    textStyle: { color: theme.tooltipText },
                    valueFormatter: (value: number) => formatMoney(value),
                },
                legend: {
                    orient: 'horizontal',
                    bottom: 8,
                    left: 'center',
                    icon: 'circle',
                    itemWidth: 9,
                    itemHeight: 9,
                    textStyle: { color: theme.muted, fontSize: 12 },
                },
                series: [{
                    type: 'pie',
                    radius: chartType === 'donut' ? ['42%', '66%'] : ['0%', '66%'],
                    center: ['50%', '46%'],
                    avoidLabelOverlap: true,
                    itemStyle: { borderRadius: 6, borderColor: theme.surface, borderWidth: 2 },
                    label: { color: theme.text, fontSize: 12, formatter: '{b}\n{d}%' },
                    labelLine: { lineStyle: { color: theme.line } },
                    data: chartRows.map((row) => ({ name: row.label, value: row.value })),
                }],
            };
        }

        const color = transactionType === 'income' ? '#3ba191' : '#e07a3f';
        const seriesType = chartType === 'bar' ? 'bar' : 'line';

        return {
            backgroundColor: 'transparent',
            color: [color],
            grid: { left: 56, right: 24, top: 28, bottom: 40 },
            tooltip: {
                trigger: 'axis',
                backgroundColor: theme.tooltipBg,
                borderColor: theme.line,
                textStyle: { color: theme.tooltipText },
                valueFormatter: (value: number) => formatMoney(value),
            },
            xAxis: {
                type: 'category',
                data: chartRows.map((row) => row.label),
                axisLine: { lineStyle: { color: theme.line } },
                axisTick: { show: false },
                axisLabel: { color: theme.muted },
            },
            yAxis: {
                type: 'value',
                splitLine: { lineStyle: { color: theme.line } },
                axisLabel: { color: theme.muted, formatter: (value: number) => formatAxisValue(value) },
            },
            series: [{
                type: seriesType,
                data: chartRows.map((row) => row.value),
                smooth: chartType === 'area',
                symbol: 'none',
                barMaxWidth: 26,
                itemStyle: { color, borderRadius: chartType === 'bar' ? [4, 4, 0, 0] : 0 },
                lineStyle: { width: 2.4, color },
                areaStyle: chartType === 'area'
                    ? {
                        color: {
                            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                            colorStops: [
                                { offset: 0, color: `${color}52` },
                                { offset: 1, color: `${color}05` },
                            ],
                        },
                    }
                    : undefined,
            }],
        };
    }, [chartRows, chartType, theme, transactionType]);

    function buildFilterData(): InsightsExplorerFilterData {
        return {
            queries,
            timezoneUsedForDateRange: 0,
            datatableQuerySource: '',
            countPerPage: 15,
            chartType,
            categoryDimension,
            seriesDimension: 'none',
            amountRangeCount: 5,
            valueMetric,
            chartSortingType,
            customChartDisplayLayout: 0,
            customChartScript: JSON.stringify({
                transactionType,
                dateRange,
                chartType,
                categoryDimension,
                valueMetric,
                chartSortingType,
                customStart: customRange.start,
                customEnd: customRange.end,
            }),
        };
    }

    function navigateExplorer(id?: string, nextTab: ExplorerTab = activeTab): void {
        navigate(`/insights/explorer${id ? `?id=${id}` : ''}${id ? '&' : '?'}tab=${nextTab}`, { replace: true });
    }

    function persist(asNew: boolean): void {
        const name = window.prompt(asNew ? 'Exploration name' : 'Exploration name', saved?.name ?? '')?.trim();
        if (!name) {
            return;
        }

        const data = buildFilterData();
        const request = saved && !asNew
            ? modifyExplorer({ id: saved.id, name, data, hidden: saved.hidden })
            : addExplorer({ name, data, clientSessionId: createClientSessionId() });

        request
            .then((result) => {
                showSnackbarMessage(asNew ? 'Exploration saved as new' : 'Exploration saved');
                setSaved(result);
                navigateExplorer(result.id, activeTab);
                refreshList();
            })
            .catch((error: unknown) => {
                showSnackbarMessage(error instanceof Error ? error.message : 'Failed to save exploration');
            });
    }

    function restoreExploration(): void {
        if (!saved) {
            showSnackbarMessage('No saved exploration to restore');
            return;
        }
        applyExplorer(saved);
        showSnackbarMessage('Exploration restored to last saved state');
    }

    function renameExploration(): void {
        if (!saved) {
            showSnackbarMessage('Save the exploration before renaming it');
            return;
        }
        const name = window.prompt('Exploration name', saved.name)?.trim();
        if (!name) {
            return;
        }
        modifyExplorer({ id: saved.id, name, data: saved.data ?? buildFilterData(), hidden: saved.hidden })
            .then((result) => {
                setSaved(result);
                refreshList();
                showSnackbarMessage('Exploration renamed');
            })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to rename exploration'));
    }

    function toggleHidden(): void {
        if (!saved) {
            showSnackbarMessage('Save the exploration before hiding it');
            return;
        }
        hideExplorer({ id: saved.id, hidden: !saved.hidden })
            .then(() => {
                refreshList();
                if (!saved.hidden) {
                    navigateExplorer(undefined, activeTab);
                }
                setSaved(null);
                showSnackbarMessage(saved.hidden ? 'Exploration unhidden' : 'Exploration hidden');
            })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to hide exploration'));
    }

    function removeExploration(): void {
        if (!saved || !window.confirm(`Delete exploration "${saved.name}"?`)) {
            return;
        }
        deleteExplorer({ id: saved.id })
            .then(() => {
                setSaved(null);
                navigateExplorer(undefined, activeTab);
                refreshList();
                showSnackbarMessage('Exploration deleted');
            })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to delete exploration'));
    }

    function shiftDateRange(delta: number): void {
        const { start, end } = statisticsRangeFor(dateRange, customRange);
        const offset = Math.max(1, end.diff(start, 'days') + 1) * delta;
        setCustomRange({
            start: start.clone().add(offset, 'days').format('YYYY-MM-DD'),
            end: end.clone().add(offset, 'days').format('YYYY-MM-DD'),
        });
        setDateRange('Custom date range');
    }

    function switchTab(next: ExplorerTab): void {
        setActiveTab(next);
        navigateExplorer(saved?.id, next);
    }

    const navItems = (
        <>
            <div className="mb-2">
                <div className="folio-seg" role="tablist" aria-label="Explorer tabs">
                    {TABS.map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            role="tab"
                            aria-selected={activeTab === tab.value}
                            className={cn('folio-seg__btn', activeTab === tab.value && 'folio-seg__btn--active')}
                            onClick={() => switchTab(tab.value)}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            <hr className="folio-divider" />

            <li className="nav-link">
                <a
                    href="/insights/explorer"
                    className={cn(!saved && 'router-link-exact-active')}
                    onClick={(event) => {
                        event.preventDefault();
                        setSaved(null);
                        setQueries(defaultQueries(transactionType));
                        navigateExplorer(undefined, activeTab);
                    }}
                >
                    <span className="nav-item-title text-truncate">New Exploration</span>
                </a>
            </li>
            {!listLoading && explorations.filter((item) => !item.hidden).map((explorer) => (
                <li key={explorer.id} className="nav-link">
                    <a
                        href={`/insights/explorer?id=${explorer.id}`}
                        className={cn(saved?.id === explorer.id && 'router-link-exact-active')}
                        onClick={(event) => {
                            event.preventDefault();
                            applyExplorer(explorer);
                            navigateExplorer(explorer.id, activeTab);
                        }}
                    >
                        <span className="nav-item-title text-truncate">{explorer.name || 'Untitled Exploration'}</span>
                    </a>
                </li>
            ))}
            {listLoading && <li className="nav-link text-body-medium text-medium-emphasis">Loading…</li>}
        </>
    );

    return (
        <PageLayout navItems={navItems}>
            <section className="folio-panel min-h-[800px]">
                <div className="folio-panel__title">
                    <span>Insights Explorer</span>

                    <PeriodSwitcher
                        className="ms-4"
                        options={EXPLORER_DATE_RANGES}
                        value={dateRange}
                        onChange={setDateRange}
                        onShift={shiftDateRange}
                        canShift={dateRange !== 'All' && dateRange !== 'Recent 12 months'}
                    />

                    <button type="button" className="folio-btn folio-btn--icon ms-2" aria-label="Refresh" onClick={() => { reload(); setDataLoadKey((key) => key + 1); }}>
                        <MdiIcon path={mdiRefresh} size={22} />
                    </button>

                    <div className="ms-auto flex items-center">
                        <Menu
                            portal
                            openOnHover
                            align="end"
                            trigger={({ open, toggle }) => (
                                <button
                                    type="button"
                                    className={cn('folio-btn', saved && 'folio-btn--primary')}
                                    onClick={() => {
                                        if (!open) {
                                            toggle();
                                        }
                                        persist(false);
                                    }}
                                >
                                    <MdiIcon path={mdiContentSaveOutline} size={18} /> Save Exploration
                                </button>
                            )}
                        >
                            {(close) => (
                                <>
                                    <button type="button" className="folio-menu__item" onClick={() => { close(); persist(true); }}>
                                        Save As New Exploration
                                    </button>
                                    {saved && (
                                        <button type="button" className="folio-menu__item" onClick={() => { close(); restoreExploration(); }}>
                                            Restore to Last Saved
                                        </button>
                                    )}
                                </>
                            )}
                        </Menu>

                        <Menu
                            portal
                            align="end"
                            trigger={({ toggle }) => (
                                <button type="button" className="folio-btn folio-btn--icon ms-2" aria-label="More" onClick={toggle}>
                                    <MdiIcon path={mdiDotsVertical} size={20} />
                                </button>
                            )}
                        >
                            {(close) => (
                                <>
                                    {saved && (
                                        <>
                                            <button type="button" className="folio-menu__item" onClick={() => { close(); renameExploration(); }}>
                                                <MdiIcon path={mdiPencilOutline} size={18} /> Rename Exploration
                                            </button>
                                            <button type="button" className="folio-menu__item" onClick={() => { close(); toggleHidden(); }}>
                                                {saved.hidden
                                                    ? <><MdiIcon path={mdiEyeOutline} size={18} /> Unhide Exploration</>
                                                    : <><MdiIcon path={mdiEyeOffOutline} size={18} /> Hide Exploration</>}
                                            </button>
                                            <button type="button" className="folio-menu__item" onClick={() => { close(); removeExploration(); }}>
                                                <MdiIcon path={mdiDeleteOutline} size={18} /> Delete Exploration
                                            </button>
                                            <hr className="folio-divider" />
                                        </>
                                    )}
                                    <button type="button" className="folio-menu__item" onClick={() => { close(); window.print(); }}>
                                        Export Results
                                    </button>
                                </>
                            )}
                        </Menu>
                    </div>
                </div>

                {dateRange === 'Custom date range' && (
                    <div className="flex flex-wrap items-center gap-3 px-[18px] pb-3 text-body-medium">
                        <span className="text-medium-emphasis">Custom Date Range</span>
                        <input type="date" className="folio-input" value={customRange.start} onChange={(event) => setCustomRange((range) => ({ ...range, start: event.target.value }))} />
                        <span className="text-medium-emphasis">–</span>
                        <input type="date" className="folio-input" value={customRange.end} onChange={(event) => setCustomRange((range) => ({ ...range, end: event.target.value }))} />
                    </div>
                )}

                <hr className="folio-divider" />

                {activeTab === 'query' && (
                    <div className="folio-panel__body">
                        <div className="mb-3 flex items-center gap-2">
                            <span className="text-body-large">Queries</span>
                            <button
                                type="button"
                                className="folio-btn ms-auto"
                                onClick={() => setQueries((current) => [
                                    ...current,
                                    {
                                        id: createClientSessionId(),
                                        name: `Query #${current.length + 1}`,
                                        conditions: [{
                                            relation: 'first',
                                            condition: { field: 'transactionType', operator: 'in', value: [transactionType === 'expense' ? 3 : 2] },
                                        }],
                                    },
                                ])}
                            >
                                Add Query
                            </button>
                        </div>
                        {queries.map((query, index) => (
                            <div key={query.id} className="folio-account-card mb-3 rounded-[var(--ebk-radius-lg)] border border-[rgba(var(--ebk-border),0.08)]">
                                <div className="flex items-center gap-3">
                                    <span className="folio-chip" style={{ background: `${LEGEND_COLORS[index % LEGEND_COLORS.length]}22`, color: LEGEND_COLORS[index % LEGEND_COLORS.length] }}>
                                        Query #{index + 1}
                                    </span>
                                    <input
                                        className="folio-input flex-1"
                                        value={query.name}
                                        onChange={(event) => setQueries((current) => current.map((item) => item.id === query.id ? { ...item, name: event.target.value } : item))}
                                    />
                                    <button
                                        type="button"
                                        className="folio-btn folio-btn--icon"
                                        aria-label="Remove query"
                                        disabled={queries.length === 1}
                                        onClick={() => setQueries((current) => current.filter((item) => item.id !== query.id))}
                                    >
                                        <MdiIcon path={mdiDeleteOutline} size={18} />
                                    </button>
                                </div>
                                <p className="mt-2 text-body-medium text-medium-emphasis">
                                    {query.conditions.length === 0
                                        ? 'No conditions defined. All transactions will match.'
                                        : query.conditions.map((item) => `${item.condition?.field ?? ''} ${item.condition?.operator ?? ''} ${JSON.stringify(item.condition?.value ?? [])}`).join(' ')}
                                </p>
                            </div>
                        ))}
                    </div>
                )}

                {activeTab === 'table' && (
                    <div className="folio-table-wrap px-[18px] pb-4">
                        <table className="folio-table">
                            <thead>
                                <tr>
                                    <th>Time</th>
                                    <th>Category</th>
                                    <th>Account</th>
                                    <th>Description</th>
                                    <th className="folio-amount-cell">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {matchedTransactions.map((transaction) => (
                                    <tr key={transaction.id}>
                                        <td>{moment.unix(transaction.time).format('YYYY-MM-DD HH:mm')}</td>
                                        <td>{transaction.category?.name ?? '—'}</td>
                                        <td>{transaction.sourceAccount?.name ?? '—'}</td>
                                        <td>{transaction.comment || '—'}</td>
                                        <td className={cn('folio-amount-cell', transactionType === 'income' ? 'text-income' : 'text-expense')}>
                                            {formatMoney(transaction.sourceAmount, transaction.sourceAccount?.currency)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {tableLoading && <div className="py-4 text-center text-body-medium text-medium-emphasis">Loading transactions…</div>}
                        {!tableLoading && matchedTransactions.length === 0 && (
                            <div className="py-4 text-center text-body-medium text-medium-emphasis">No transactions in this period.</div>
                        )}
                    </div>
                )}

                {activeTab === 'chart' && (
                    <>
                        <div className="explorer-controls flex items-center gap-2 overflow-x-auto px-4 py-3">
                            <label className="explorer-control">
                                <span>Chart Type</span>
                                <select className="folio-select" value={chartType} onChange={(event) => setChartType(event.target.value as ChartType)}>
                                    {CHART_TYPES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                </select>
                            </label>
                            <label className="explorer-control">
                                <span>Axis / Category</span>
                                <select className="folio-select" value={categoryDimension} onChange={(event) => setCategoryDimension(event.target.value as CategoryDimension)}>
                                    {CATEGORY_DIMENSIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                </select>
                            </label>
                            <label className="explorer-control">
                                <span>Series</span>
                                <select className="folio-select" value="none" disabled>
                                    {SERIES_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                </select>
                            </label>
                            <label className="explorer-control">
                                <span>Value Metric</span>
                                <select className="folio-select" value={valueMetric} onChange={(event) => setValueMetric(event.target.value)}>
                                    {VALUE_METRICS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                </select>
                            </label>
                            <label className="explorer-control">
                                <span>Sort Order</span>
                                <select className="folio-select" value={chartSortingType} onChange={(event) => setChartSortingType(Number(event.target.value) as SortingType)}>
                                    {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                </select>
                            </label>
                        </div>

                        <div className="px-[18px] pb-2">
                            <div className="explorer-legend">
                                {queries.map((query, index) => (
                                    <span key={query.id} className="explorer-legend__item">
                                        <span className="explorer-legend__swatch" style={{ background: LEGEND_COLORS[index % LEGEND_COLORS.length] }} />
                                        {query.name || `Query #${index + 1}`}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="px-[18px] pb-4">
                            {loading ? (
                                <div className="flex h-[440px] items-center justify-center text-body-medium text-medium-emphasis">Loading chart…</div>
                            ) : (
                                <EChart option={option} className="h-[440px] w-full" />
                            )}
                        </div>

                        <div className="folio-stat-overview">
                            <span className="folio-stat-subtitle">{dataType?.name ?? 'Total'}</span>
                            <span className={cn('folio-stat-amount', transactionType === 'income' ? 'text-income' : 'text-expense')}>
                                {formatMoney(total)}
                            </span>
                        </div>
                    </>
                )}
            </section>
        </PageLayout>
    );
}
