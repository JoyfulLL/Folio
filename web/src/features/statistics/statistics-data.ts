import moment from 'moment';
import { mdiWalletOutline } from '@mdi/js';
import { getTransactionAmounts, getTransactionStatistics, getTransactionStatisticTrends, getTransactionStatisticAssetTrends } from '@/api/transactions';
import type { AccountInfoResponse } from '@/api/types';
import { fetchAccounts, fetchTransactionCategories, flattenCategories, sumAmounts, useApiData } from '@/features/overview/overview-data';
import { FALLBACK_CATEGORY_COLOR, FALLBACK_CATEGORY_ICON } from '@/features/overview/overview-data';
import { ChartDateAggregationType } from '@/core/statistics';
import { centsToNumber, sumCents } from '@/shared/lib/money';


export type AnalysisType = 'categorical' | 'trend' | 'asset';

export interface CategoricalItem {
    id: string;
    name: string;
    value: number;
    percent: number;
    color: string;
    icon: string;
}

export interface SeriesPoint {
    label: string;
    value: number;
    /** Year-month key (YYYY-MM) used to regroup monthly points. */
    key?: string;
}

export interface StatisticsData {
    items: CategoricalItem[];
    total: number;
    income: number;
    expense: number;
    series: SeriesPoint[];
    accountNames: string[];
    /** Account ids still included after applying the statistics filter. */
    finalAccountIds: string[];
    /** Category ids still included after applying the statistics filter. */
    finalCategoryIds: string[];
    /** Plain accounts used to resolve account ids for per-currency chart items. */
    currencyAccounts: Array<{ id: string; currency: string; isAsset: boolean; isLiability: boolean }>;
}

/** Mirrors the original statistics store filter: ids mapped to true are excluded. */
export interface StatisticsDataFilter {
    excludedAccountIds: Record<string, boolean>;
    excludedCategoryIds: Record<string, boolean>;
    tagFilter: string;
    keyword: string;
    matchMode: number;
}

function includedIdsKey(ids: Record<string, boolean>): string {
    return Object.keys(ids).filter((id) => ids[id]).sort().join(',');
}

export interface ChartDataTypeOption {
    id: string;
    name: string;
    analysisType: AnalysisType;
    kind: 'income' | 'expense' | 'net' | 'overview';
    /** Corresponding ChartDataType.type value from core/statistics.ts. */
    chartDataType: number;
}

export const ANALYSIS_TYPES: Array<{ value: AnalysisType; label: string }> = [
    { value: 'categorical', label: 'Categorical Analysis' },
    { value: 'trend', label: 'Trend Analysis' },
    { value: 'asset', label: 'Asset Trends' },
];

export const CATEGORICAL_CHART_TYPES = [
    { value: 'pie', label: 'Pie Chart' },
    { value: 'bar', label: 'Bar Chart' },
    { value: 'radar', label: 'Radar Chart' },
];
export const TREND_CHART_TYPES = [
    { value: 'area', label: 'Area Chart' },
    { value: 'column', label: 'Column Chart' },
    { value: 'bubble', label: 'Bubble Chart' },
];
export const ASSET_CHART_TYPES = [
    { value: 'area', label: 'Area Chart' },
    { value: 'smooth-area', label: 'Smooth Area Chart' },
    { value: 'column', label: 'Column Chart' },
    { value: 'boxplot', label: 'Boxplot Chart' },
    { value: 'candlestick', label: 'Candlestick Chart' },
];
export const SORT_OPTIONS = [
    { value: 'amount', label: 'Amount' },
    { value: 'display-order', label: 'Display Order' },
    { value: 'name', label: 'Name' },
];
export const DATE_RANGES = ['This month', 'Last month', 'This year', 'Last year', 'Recent 12 months', 'All'];

export const EXPLORER_DATE_RANGES = [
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
    'Recent 12 months',
    'Custom date range',
] as const;

export const DATA_TYPES: ChartDataTypeOption[] = [
    { id: 'overview', name: 'Overview', analysisType: 'categorical', kind: 'overview', chartDataType: 16 },
    { id: 'outflows-by-account', name: 'Outflows By Account', analysisType: 'categorical', kind: 'expense', chartDataType: 11 },
    { id: 'expense-by-account', name: 'Expense By Account', analysisType: 'categorical', kind: 'expense', chartDataType: 0 },
    { id: 'expense-by-primary-category', name: 'Expense By Primary Category', analysisType: 'categorical', kind: 'expense', chartDataType: 1 },
    { id: 'expense-by-secondary-category', name: 'Expense By Secondary Category', analysisType: 'categorical', kind: 'expense', chartDataType: 2 },
    { id: 'inflows-by-account', name: 'Inflows By Account', analysisType: 'categorical', kind: 'income', chartDataType: 12 },
    { id: 'income-by-account', name: 'Income By Account', analysisType: 'categorical', kind: 'income', chartDataType: 3 },
    { id: 'income-by-primary-category', name: 'Income By Primary Category', analysisType: 'categorical', kind: 'income', chartDataType: 4 },
    { id: 'income-by-secondary-category', name: 'Income By Secondary Category', analysisType: 'categorical', kind: 'income', chartDataType: 5 },
    { id: 'account-total-assets', name: 'Account Total Assets', analysisType: 'categorical', kind: 'net', chartDataType: 6 },
    { id: 'account-total-liabilities', name: 'Account Total Liabilities', analysisType: 'categorical', kind: 'net', chartDataType: 7 },
    { id: 'total-assets-by-currency', name: 'Total Assets By Currency', analysisType: 'categorical', kind: 'net', chartDataType: 18 },
    { id: 'total-liabilities-by-currency', name: 'Total Liabilities By Currency', analysisType: 'categorical', kind: 'net', chartDataType: 19 },
    { id: 'trend-outflows-by-account', name: 'Outflows By Account', analysisType: 'trend', kind: 'expense', chartDataType: 11 },
    { id: 'trend-expense-by-account', name: 'Expense By Account', analysisType: 'trend', kind: 'expense', chartDataType: 0 },
    { id: 'trend-expense-by-primary-category', name: 'Expense By Primary Category', analysisType: 'trend', kind: 'expense', chartDataType: 1 },
    { id: 'trend-expense-by-secondary-category', name: 'Expense By Secondary Category', analysisType: 'trend', kind: 'expense', chartDataType: 2 },
    { id: 'trend-inflows-by-account', name: 'Inflows By Account', analysisType: 'trend', kind: 'income', chartDataType: 12 },
    { id: 'trend-income-by-account', name: 'Income By Account', analysisType: 'trend', kind: 'income', chartDataType: 3 },
    { id: 'trend-income-by-primary-category', name: 'Income By Primary Category', analysisType: 'trend', kind: 'income', chartDataType: 4 },
    { id: 'trend-income-by-secondary-category', name: 'Income By Secondary Category', analysisType: 'trend', kind: 'income', chartDataType: 5 },
    { id: 'total-outflows', name: 'Total Outflows', analysisType: 'trend', kind: 'expense', chartDataType: 13 },
    { id: 'total-expense', name: 'Total Expense', analysisType: 'trend', kind: 'expense', chartDataType: 8 },
    { id: 'total-inflows', name: 'Total Inflows', analysisType: 'trend', kind: 'income', chartDataType: 14 },
    { id: 'total-income', name: 'Total Income', analysisType: 'trend', kind: 'income', chartDataType: 9 },
    { id: 'net-cash-flow', name: 'Net Cash Flow', analysisType: 'trend', kind: 'net', chartDataType: 15 },
    { id: 'net-income', name: 'Net Income', analysisType: 'trend', kind: 'net', chartDataType: 10 },
    { id: 'account-total-assets-trend', name: 'Account Total Assets', analysisType: 'asset', kind: 'net', chartDataType: 6 },
    { id: 'account-total-liabilities-trend', name: 'Account Total Liabilities', analysisType: 'asset', kind: 'net', chartDataType: 7 },
    { id: 'net-worth', name: 'Net Worth', analysisType: 'asset', kind: 'net', chartDataType: 17 },
];

export function statisticsRangeFor(dateRange: number | string, custom?: { start: string; end: string }): { start: moment.Moment; end: moment.Moment } {
    if (typeof dateRange === 'number') {
        return rangeFor(dateRange);
    }

    const now = moment();

    switch (dateRange) {
        case 'All':
            return { start: moment(0).add(1, 'day'), end: now.clone().add(1, 'year') };
        case 'Today':
            return { start: now.clone().startOf('day'), end: now.clone().endOf('day') };
        case 'Yesterday': {
            const yesterday = now.clone().subtract(1, 'day');
            return { start: yesterday.startOf('day'), end: yesterday.endOf('day') };
        }
        case 'Recent 7 days':
            return { start: now.clone().subtract(6, 'days').startOf('day'), end: now.clone().endOf('day') };
        case 'Recent 30 days':
            return { start: now.clone().subtract(29, 'days').startOf('day'), end: now.clone().endOf('day') };
        case 'This week':
            return { start: now.clone().startOf('week'), end: now.clone().endOf('week') };
        case 'Last week': {
            const lastWeek = now.clone().subtract(1, 'week');
            return { start: lastWeek.startOf('week'), end: lastWeek.endOf('week') };
        }
        case 'Last month': {
            const lastMonth = now.clone().subtract(1, 'month');
            return { start: lastMonth.startOf('month'), end: lastMonth.endOf('month') };
        }
        case 'This year':
            return { start: now.clone().startOf('year'), end: now.clone().endOf('year') };
        case 'Last year': {
            const lastYear = now.clone().subtract(1, 'year');
            return { start: lastYear.startOf('year'), end: lastYear.endOf('year') };
        }
        case 'This fiscal year':
            return { start: now.clone().startOf('year'), end: now.clone().endOf('year') };
        case 'Last fiscal year': {
            const lastYear = now.clone().subtract(1, 'year');
            return { start: lastYear.startOf('year'), end: lastYear.endOf('year') };
        }
        case 'Recent 12 months':
            return { start: now.clone().subtract(11, 'months').startOf('month'), end: now.clone().endOf('month') };
        case 'Recent 24 months':
            return { start: now.clone().subtract(23, 'months').startOf('month'), end: now.clone().endOf('month') };
        case 'Recent 36 months':
            return { start: now.clone().subtract(35, 'months').startOf('month'), end: now.clone().endOf('month') };
        case 'Recent 2 years':
            return { start: now.clone().startOf('year').subtract(1, 'year'), end: now.clone().endOf('year') };
        case 'Recent 3 years':
            return { start: now.clone().startOf('year').subtract(2, 'year'), end: now.clone().endOf('year') };
        case 'Recent 5 years':
            return { start: now.clone().startOf('year').subtract(4, 'year'), end: now.clone().endOf('year') };
        case 'Custom date range': {
            const start = moment(custom?.start || now.clone().startOf('month').format('YYYY-MM-DD'), 'YYYY-MM-DD');
            const end = moment(custom?.end || now.format('YYYY-MM-DD'), 'YYYY-MM-DD');
            return {
                start: (start.isValid() ? start : now.clone().startOf('month')).startOf('day'),
                end: (end.isValid() ? end : now).endOf('day'),
            };
        }
        default:
            return { start: now.clone().startOf('month'), end: now.clone().endOf('month') };
    }
}

function rangeFor(index: number): { start: moment.Moment; end: moment.Moment } {
    const now = moment();

    if (index === 0) {
        return { start: moment().startOf('month'), end: moment().endOf('month') };
    }
    if (index === 1) {
        return { start: moment().subtract(1, 'month').startOf('month'), end: moment().subtract(1, 'month').endOf('month') };
    }
    if (index === 2) {
        return { start: moment().startOf('year'), end: moment().endOf('year') };
    }
    if (index === 3) {
        return { start: moment().subtract(1, 'year').startOf('year'), end: moment().subtract(1, 'year').endOf('year') };
    }
    if (index === 4) {
        return { start: moment().subtract(11, 'months').startOf('month'), end: now.endOf('month') };
    }

    return { start: moment(0).add(1, 'day'), end: moment().add(1, 'year').endOf('year') };
}

function withPercent(items: CategoricalItem[]): CategoricalItem[] {
    const total = sumCents(items.map((item) => item.value)) || 1;
    return items.map((item) => ({ ...item, percent: (item.value / total) * 100 }));
}

function typeFor(dataType: ChartDataTypeOption): number | undefined {
    if (dataType.kind === 'expense') {
        return 3;
    }
    if (dataType.kind === 'income') {
        return 2;
    }
    return undefined;
}

export function useStatisticsData(
    dataType: ChartDataTypeOption | undefined,
    analysisType: AnalysisType,
    dateRange: number | string,
    customRange?: { start: string; end: string },
    filter?: StatisticsDataFilter,
    aggregation?: number,
) {
    return useApiData<StatisticsData>(async () => {
        const { start, end } = statisticsRangeFor(dateRange, customRange);
        const startTime = start.unix();
        const endTime = end.unix();
        const empty: StatisticsData = {
            items: [],
            total: 0,
            income: 0,
            expense: 0,
            series: [],
            accountNames: [],
            finalAccountIds: [],
            finalCategoryIds: [],
            currencyAccounts: [],
        };
        const excludedAccountIds = filter?.excludedAccountIds ?? {};
        const excludedCategoryIds = filter?.excludedCategoryIds ?? {};
        const tagFilter = filter?.tagFilter ?? '';
        const keyword = filter?.keyword ?? '';
        const matchMode = filter?.matchMode ?? 0;

        if (!dataType) {
            return empty;
        }

        if (analysisType === 'asset') {
            const [trends, accounts] = await Promise.all([
                getTransactionStatisticAssetTrends({ startTime, endTime }),
                fetchAccounts(),
            ]);
            const assetMode = dataType.id === 'net-worth'
                ? 'net'
                : dataType.id === 'account-total-liabilities-trend' ? 'liability' : 'asset';
            const accountById = new Map<string, AccountInfoResponse>();
            for (const account of accounts) {
                accountById.set(account.id, account);
                for (const sub of account.subAccounts ?? []) {
                    accountById.set(sub.id, sub);
                }
            }
            const sorted = [...trends].sort((left, right) =>
                (left.year * 10000 + left.month * 100 + left.day) - (right.year * 10000 + right.month * 100 + right.day));
            const lastBalanceByAccount = new Map<string, number>();

            const updateBalances = (items: typeof sorted[number]['items']): void => {
                for (const item of items) {
                    if (excludedAccountIds[item.accountId]) {
                        continue;
                    }
                    const account = accountById.get(item.accountId);
                    const isAsset = !!account?.isAsset;
                    const isLiability = !!account?.isLiability;
                    if (assetMode === 'asset' && !isAsset) {
                        continue;
                    }
                    if (assetMode === 'liability' && !isLiability) {
                        continue;
                    }
                    if (assetMode === 'net' && !isAsset && !isLiability) {
                        continue;
                    }
                    let balance = centsToNumber(item.accountClosingBalance);
                    if (isLiability) {
                        balance = -balance;
                    }
                    lastBalanceByAccount.set(item.accountId, balance);
                }
            };

            const combinedBalance = (): number => {
                let total = 0;
                for (const balance of lastBalanceByAccount.values()) {
                    total = sumCents([total, balance]);
                }
                return total;
            };

            const series: SeriesPoint[] = [];

            if (aggregation === ChartDateAggregationType.Day.type) {
                let previousDay: moment.Moment | null = null;

                for (const point of sorted) {
                    const day = moment({ year: point.year, month: point.month - 1, day: point.day });

                    if (previousDay) {
                        const fill: moment.Moment = previousDay.clone().add(1, 'day');
                        while (fill.isBefore(day, 'day')) {
                            series.push({ key: fill.format('YYYY-MM-DD'), label: fill.format('MMM D'), value: combinedBalance() });
                            fill.add(1, 'day');
                        }
                    }

                    updateBalances(point.items);
                    series.push({ key: day.format('YYYY-MM-DD'), label: day.format('MMM D'), value: combinedBalance() });
                    previousDay = day;
                }
            } else {
                const monthlyTotals = new Map<string, number>();

                for (const point of sorted) {
                    updateBalances(point.items);
                    monthlyTotals.set(`${point.year}-${String(point.month).padStart(2, '0')}`, combinedBalance());
                }

                let running = 0;
                for (let cursor = start.clone(); cursor.isSameOrBefore(end, 'month'); cursor.add(1, 'month')) {
                    const key = cursor.format('YYYY-MM');
                    const monthTotal = monthlyTotals.get(key);
                    if (monthTotal !== undefined) {
                        running = monthTotal;
                    }
                    series.push({ label: cursor.format('MMM'), value: running, key });
                }
            }

            return { ...empty, series, total: sumCents(series.map((point) => point.value)) };
        }

        if (analysisType === 'trend') {
            const [trends, categories] = await Promise.all([
                getTransactionStatisticTrends({
                    startYearMonth: start.format('YYYY-MM'),
                    endYearMonth: end.format('YYYY-MM'),
                    tagFilter,
                    keyword,
                    matchMode,
                    useTransactionTimezone: true,
                }),
                fetchTransactionCategories(),
            ]);
            const categoryMap = flattenCategories(categories);
            const wantedType = typeFor(dataType);
            const totals = new Map<string, number>();

            for (const point of trends) {
                const key = `${point.year}-${String(point.month).padStart(2, '0')}`;
                let value = 0;
                for (const item of point.items) {
                    if (excludedAccountIds[item.accountId] || excludedCategoryIds[item.categoryId]) {
                        continue;
                    }
                    const category = categoryMap.get(item.categoryId);
                    const matches = wantedType === undefined || (wantedType === 2 ? category?.type === 1 : category?.type === 2);
                    if (!matches) {
                        continue;
                    }
                    value = sumCents([value, Math.abs(centsToNumber(item.amount))]);
                }
                totals.set(key, sumCents([totals.get(key), value]));
            }

            const series: SeriesPoint[] = [];
            for (let cursor = start.clone(); cursor.isSameOrBefore(end, 'month'); cursor.add(1, 'month')) {
                const key = cursor.format('YYYY-MM');
                series.push({
                    label: cursor.format('MMM'),
                    value: totals.get(key) ?? 0,
                    key,
                });
            }

            return { ...empty, series, total: sumCents(series.map((point) => point.value)) };
        }

        const [statistics, categories, accounts, amountResult] = await Promise.all([
            getTransactionStatistics({ startTime, endTime, useTransactionTimezone: true, type: typeFor(dataType), tagFilter, keyword, matchMode }),
            fetchTransactionCategories(),
            fetchAccounts(),
            getTransactionAmounts({
                ranges: [{ name: 'range', startTime, endTime }],
                useTransactionTimezone: true,
                tagFilter,
                excludeAccountIds: Object.keys(excludedAccountIds).filter((id) => excludedAccountIds[id]),
                excludeCategoryIds: Object.keys(excludedCategoryIds).filter((id) => excludedCategoryIds[id]),
            }),
        ]);
        const categoryMap = flattenCategories(categories);
        const byAccount = dataType.id.includes('by-account');
        const bySecondary = dataType.id.includes('secondary-category');
        const byCurrency = dataType.id.includes('by-currency');
        const buckets = new Map<string, number>();

        for (const item of statistics.items) {
            if (excludedAccountIds[item.accountId] || excludedCategoryIds[item.categoryId]) {
                continue;
            }

            if (byCurrency) {
                const account = accounts.find((candidate) => candidate.id === item.accountId);
                const key = account?.currency ?? 'Unknown';
                buckets.set(key, sumCents([buckets.get(key), Math.abs(centsToNumber(item.amount))]));
                continue;
            }

            if (byAccount) {
                const account = accounts.find((candidate) => candidate.id === item.accountId);
                const key = account?.id ?? item.accountId;
                buckets.set(key, sumCents([buckets.get(key), Math.abs(centsToNumber(item.amount))]));
                continue;
            }

            let category = categoryMap.get(item.categoryId);
            if (!category) {
                continue;
            }
            if (!bySecondary && category.parentId !== '0') {
                category = categoryMap.get(category.parentId) ?? category;
            }
            buckets.set(category.id, sumCents([buckets.get(category.id), Math.abs(centsToNumber(item.amount))]));
        }

        const items = withPercent(
            [...buckets.entries()].map(([id, value]) => {
                const category = categoryMap.get(id);
                const account = accounts.find((candidate) => candidate.id === id);
                return {
                    id,
                    name: category?.name ?? account?.name ?? id,
                    value,
                    percent: 0,
                    color: category?.color ? `#${category.color}` : FALLBACK_CATEGORY_COLOR,
                    icon: category?.icon ? FALLBACK_CATEGORY_ICON : mdiWalletOutline,
                };
            }),
        ).sort((left, right) => right.value - left.value);

        const accountNames = accounts.map((account) => account.name);

        const finalAccountIds: string[] = [];
        const currencyAccounts: StatisticsData['currencyAccounts'] = [];

        for (const account of accounts) {
            if (account.subAccounts && account.subAccounts.length > 0) {
                if (!excludedAccountIds[account.id] && account.subAccounts.every((sub) => !excludedAccountIds[sub.id])) {
                    finalAccountIds.push(account.id);
                }
                for (const sub of account.subAccounts) {
                    if (!excludedAccountIds[sub.id]) {
                        finalAccountIds.push(sub.id);
                    }
                    currencyAccounts.push({ id: sub.id, currency: sub.currency ?? account.currency, isAsset: !!sub.isAsset, isLiability: !!sub.isLiability });
                }
            } else {
                if (!excludedAccountIds[account.id]) {
                    finalAccountIds.push(account.id);
                }
                currencyAccounts.push({ id: account.id, currency: account.currency, isAsset: !!account.isAsset, isLiability: !!account.isLiability });
            }
        }

        const finalCategoryIds: string[] = [];
        const subCategoryIdsByParent = new Map<string, string[]>();

        for (const list of Object.values(categories ?? {})) {
            for (const category of list ?? []) {
                subCategoryIdsByParent.set(category.id, (category.subCategories ?? []).map((sub) => sub.id));
            }
        }

        for (const category of categoryMap.values()) {
            if (excludedCategoryIds[category.id]) {
                continue;
            }
            if (category.parentId !== '0') {
                finalCategoryIds.push(category.id);
                continue;
            }
            const subCategoryIds = subCategoryIdsByParent.get(category.id) ?? [];
            if (subCategoryIds.length > 0 && !subCategoryIds.every((id) => !excludedCategoryIds[id])) {
                continue;
            }
            finalCategoryIds.push(category.id);
        }

        const periodTotals = sumAmounts(amountResult['range']?.amounts);

        return {
            items,
            total: items.reduce((sum, item) => sum + item.value, 0),
            income: periodTotals.income,
            expense: periodTotals.expense,
            series: [],
            accountNames,
            finalAccountIds,
            finalCategoryIds,
            currencyAccounts,
        };
    }, [
        dataType?.id,
        analysisType,
        dateRange,
        customRange?.start,
        customRange?.end,
        includedIdsKey(filter?.excludedAccountIds ?? {}),
        includedIdsKey(filter?.excludedCategoryIds ?? {}),
        filter?.tagFilter,
        filter?.keyword,
        filter?.matchMode,
        aggregation,
    ]);
}

