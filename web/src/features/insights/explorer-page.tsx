import { useMemo, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { EChart } from '@/shared/components/echart';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { useThemeStore } from '@/stores/theme';
import { cn } from '@/shared/lib/utils';
import { mdiContentSaveOutline, mdiRefresh } from '@mdi/js';
import {
    DATA_TYPES,
    DATE_RANGES,
    EXPENSE_SERIES,
    INCOME_SERIES,
    MONTH_LABELS,
    formatMoney,
    getCategoricalItems,
} from '@/features/statistics/demo-data';

type ExplorerTransactionType = 'expense' | 'income';
type ExplorerGrouping = 'time' | 'category';
type ExplorerCategoryChartType = 'pie' | 'bar';

const TRANSACTION_TYPE_OPTIONS: Array<{ value: ExplorerTransactionType; label: string }> = [
    { value: 'expense', label: 'Expense' },
    { value: 'income', label: 'Income' },
];

const GROUPING_OPTIONS: Array<{ value: ExplorerGrouping; label: string }> = [
    { value: 'time', label: 'By Month' },
    { value: 'category', label: 'By Category' },
];

const CATEGORY_CHART_TYPE_OPTIONS: Array<{ value: ExplorerCategoryChartType; label: string }> = [
    { value: 'pie', label: 'Pie Chart' },
    { value: 'bar', label: 'Bar Chart' },
];

const DEFAULT_STATISTIC_TYPE: Record<ExplorerTransactionType, string> = {
    expense: 'expense-by-primary-category',
    income: 'income-by-primary-category',
};

const DEFAULT_DATE_RANGE = 'Recent 12 months';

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
        };
    }, [mode]);
}

function formatAxisValue(value: number): string {
    return value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : `${Math.round(value / 1000)}k`;
}

export function InsightsExplorerPage() {
    const [transactionType, setTransactionType] = useState<ExplorerTransactionType>('expense');
    const [statisticTypeId, setStatisticTypeId] = useState(DEFAULT_STATISTIC_TYPE.expense);
    const [dateRange, setDateRange] = useState(DEFAULT_DATE_RANGE);
    const [grouping, setGrouping] = useState<ExplorerGrouping>('time');
    const [categoryChartType, setCategoryChartType] = useState<ExplorerCategoryChartType>('pie');

    const theme = useChartTheme();
    const isDark = theme.text !== '#5c534a';

    const statisticTypeOptions = useMemo(
        () => DATA_TYPES.filter((type) => type.kind === transactionType),
        [transactionType],
    );

    const dataType =
        statisticTypeOptions.find((type) => type.id === statisticTypeId) ?? statisticTypeOptions[0];

    const items = useMemo(() => getCategoricalItems(dataType), [dataType]);
    const series = transactionType === 'income' ? INCOME_SERIES : EXPENSE_SERIES;

    const tableRows = useMemo(() => {
        if (grouping === 'time') {
            return MONTH_LABELS.map((label, index) => ({
                key: `month-${label}`,
                label,
                value: series[index] ?? 0,
                icon: null as string | null,
                percent: null as number | null,
            }));
        }
        return items.map((item) => ({
            key: item.id,
            label: item.name,
            value: item.value,
            icon: item.icon,
            percent: item.percent,
        }));
    }, [grouping, items, series]);

    const total = tableRows.reduce((sum, row) => sum + row.value, 0);

    const option = useMemo(() => {
        if (grouping === 'category') {
            if (categoryChartType === 'bar') {
                return {
                    backgroundColor: 'transparent',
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
                        data: items.map((item) => item.name),
                        axisLine: { lineStyle: { color: theme.line } },
                        axisTick: { show: false },
                        axisLabel: { color: theme.muted },
                    },
                    yAxis: {
                        type: 'value',
                        splitLine: { lineStyle: { color: theme.line } },
                        axisLabel: {
                            color: theme.muted,
                            formatter: (value: number) => formatAxisValue(value),
                        },
                    },
                    series: [
                        {
                            type: 'bar',
                            data: items.map((item) => ({ value: item.value, itemStyle: { color: item.color } })),
                            barMaxWidth: 26,
                            itemStyle: { borderRadius: [4, 4, 0, 0] },
                        },
                    ],
                };
            }

            return {
                backgroundColor: 'transparent',
                color: items.map((item) => item.color),
                tooltip: {
                    trigger: 'item',
                    backgroundColor: theme.tooltipBg,
                    borderColor: theme.line,
                    textStyle: { color: theme.tooltipText },
                    formatter: (params: { name: string; value: number; percent: number }) =>
                        `${params.name}<br/>${formatMoney(params.value)} (${params.percent.toFixed(2)}%)`,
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
                series: [
                    {
                        type: 'pie',
                        radius: ['44%', '68%'],
                        center: ['50%', '46%'],
                        avoidLabelOverlap: true,
                        itemStyle: { borderRadius: 6, borderColor: isDark ? '#26231f' : '#ffffff', borderWidth: 2 },
                        label: { color: theme.text, fontSize: 12, formatter: '{b}\n{d}%' },
                        labelLine: { lineStyle: { color: theme.line } },
                        data: items.map((item) => ({ name: item.name, value: item.value })),
                    },
                ],
            };
        }

        const lineColor = transactionType === 'income' ? '#3ba191' : '#e07a3f';

        return {
            backgroundColor: 'transparent',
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
                data: MONTH_LABELS,
                axisLine: { lineStyle: { color: theme.line } },
                axisTick: { show: false },
                axisLabel: { color: theme.muted },
            },
            yAxis: {
                type: 'value',
                splitLine: { lineStyle: { color: theme.line } },
                axisLabel: {
                    color: theme.muted,
                    formatter: (value: number) => formatAxisValue(value),
                },
            },
            series: [
                {
                    type: 'line',
                    data: series,
                    smooth: true,
                    symbol: 'none',
                    lineStyle: { width: 2.4, color: lineColor },
                    itemStyle: { color: lineColor },
                    areaStyle: {
                        color: {
                            type: 'linear',
                            x: 0,
                            y: 0,
                            x2: 0,
                            y2: 1,
                            colorStops: [
                                { offset: 0, color: `${lineColor}52` },
                                { offset: 1, color: `${lineColor}05` },
                            ],
                        },
                    },
                },
            ],
        };
    }, [grouping, categoryChartType, items, series, transactionType, theme, isDark]);

    const switchTransactionType = (next: ExplorerTransactionType) => {
        if (next === transactionType) {
            return;
        }
        setTransactionType(next);
        setStatisticTypeId(DEFAULT_STATISTIC_TYPE[next]);
    };

    return (
        <div className="flex flex-col gap-4 p-4">
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Insights Explorer</span>
                    <button
                        type="button"
                        className="folio-btn folio-btn--icon ms-auto"
                        aria-label="Refresh"
                        onClick={() => showSnackbarMessage('Data has been updated')}
                    >
                        <MdiIcon path={mdiRefresh} size={22} />
                    </button>
                    <button
                        type="button"
                        className="folio-btn folio-btn--primary"
                        onClick={() => showSnackbarMessage('Exploration saved')}
                    >
                        <MdiIcon path={mdiContentSaveOutline} size={18} /> Save Exploration
                    </button>
                </div>

                <hr className="folio-divider" />

                <div className="folio-panel__body flex flex-wrap items-end gap-x-5 gap-y-3">
                    <div className="flex flex-col gap-1.5">
                        <span className="text-body-small font-weight-medium text-medium-emphasis">Transaction Type</span>
                        <div className="folio-seg" role="tablist" aria-label="Transaction type">
                            {TRANSACTION_TYPE_OPTIONS.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="tab"
                                    aria-selected={transactionType === option.value}
                                    className={cn('folio-seg__btn', transactionType === option.value && 'folio-seg__btn--active')}
                                    onClick={() => switchTransactionType(option.value)}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex w-64 flex-col gap-1.5">
                        <label htmlFor="explorer-statistic-type" className="text-body-small font-weight-medium text-medium-emphasis">
                            Statistic Type
                        </label>
                        <select
                            id="explorer-statistic-type"
                            className="folio-select"
                            value={statisticTypeId}
                            onChange={(event) => setStatisticTypeId(event.target.value)}
                        >
                            {statisticTypeOptions.map((type) => (
                                <option key={type.id} value={type.id}>
                                    {type.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex w-44 flex-col gap-1.5">
                        <label htmlFor="explorer-date-range" className="text-body-small font-weight-medium text-medium-emphasis">
                            Date Range
                        </label>
                        <select
                            id="explorer-date-range"
                            className="folio-select"
                            value={dateRange}
                            onChange={(event) => setDateRange(event.target.value)}
                        >
                            {DATE_RANGES.map((range) => (
                                <option key={range} value={range}>
                                    {range}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex w-40 flex-col gap-1.5">
                        <label htmlFor="explorer-grouping" className="text-body-small font-weight-medium text-medium-emphasis">
                            Grouping
                        </label>
                        <select
                            id="explorer-grouping"
                            className="folio-select"
                            value={grouping}
                            onChange={(event) => setGrouping(event.target.value as ExplorerGrouping)}
                        >
                            {GROUPING_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {grouping === 'category' && (
                        <div className="flex w-40 flex-col gap-1.5">
                            <label htmlFor="explorer-chart-type" className="text-body-small font-weight-medium text-medium-emphasis">
                                Chart Type
                            </label>
                            <select
                                id="explorer-chart-type"
                                className="folio-select"
                                value={categoryChartType}
                                onChange={(event) => setCategoryChartType(event.target.value as ExplorerCategoryChartType)}
                            >
                                {CATEGORY_CHART_TYPE_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>
            </section>

            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Chart Preview</span>
                    <span className="folio-chip ms-auto">{dateRange}</span>
                </div>

                <div className="folio-stat-overview">
                    <span className="folio-stat-subtitle">{dataType.name}</span>
                    <span
                        className={cn(
                            'folio-stat-amount',
                            transactionType === 'income' && 'text-income',
                            transactionType === 'expense' && 'text-expense',
                        )}
                    >
                        {formatMoney(total)}
                    </span>
                </div>

                <div className="px-[18px] pb-4">
                    <EChart option={option} className="h-[440px] w-full" />
                </div>
            </section>

            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Data Table</span>
                    <span className="folio-chip ms-auto">{tableRows.length} rows</span>
                </div>

                <div className="folio-table-wrap pb-4">
                    <table className="folio-table">
                        <thead>
                            <tr>
                                {grouping === 'time' ? (
                                    <>
                                        <th>Month</th>
                                        <th className="folio-amount-cell">Amount</th>
                                    </>
                                ) : (
                                    <>
                                        <th>Category</th>
                                        <th className="folio-amount-cell">Amount</th>
                                        <th className="folio-amount-cell">Percent</th>
                                    </>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {tableRows.map((row) => (
                                <tr key={row.key}>
                                    {row.icon ? (
                                        <td>
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <span className="folio-item-icon bg-primary/10 text-primary">
                                                    <MdiIcon path={row.icon} size={18} />
                                                </span>
                                                <span className="text-truncate">{row.label}</span>
                                            </div>
                                        </td>
                                    ) : (
                                        <td>{row.label}</td>
                                    )}
                                    <td
                                        className={cn(
                                            'folio-amount-cell',
                                            transactionType === 'income' && 'text-income',
                                            transactionType === 'expense' && 'text-expense',
                                        )}
                                    >
                                        {formatMoney(row.value)}
                                    </td>
                                    {grouping === 'category' && (
                                        <td className="folio-amount-cell text-medium-emphasis">
                                            {row.percent !== null ? `${row.percent.toFixed(2)}%` : '—'}
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}
