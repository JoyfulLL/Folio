import { useCallback, useEffect, useState } from 'react';
import moment from 'moment';
import { Decimal } from 'decimal.js';
import { mdiChartPie } from '@mdi/js';
import { request } from '@/api/client';
import { getLatestExchangeRates } from '@/api/exchangeRates';
import {
    getTransactionAmounts,
    getTransactionDailyAmounts,
    getTransactionStatisticAssetTrends,
    getTransactionStatistics,
    getTransactionStatisticTrends,
    getUnreconciledTransactionCounts,
    listAllTransactions,
} from '@/api/transactions';
import type {
    AccountInfoResponse,
    TransactionAmountsResponseItemAmountInfo,
    TransactionCategoryInfoResponse,
    TransactionInfoResponse,
} from '@/api/types';
import { AccountType } from '@/core/account';
import { CategoryType } from '@/core/category';
import { TransactionRelatedAccountType } from '@/core/transaction';
import { normalizeCssColor } from '@/components/base/item-icon';
import { getApplicationSettings } from '@/lib/settings';
import { countCents, getDefaultCurrency, sumCents } from '@/shared/lib/money';

export const FALLBACK_CATEGORY_ICON = mdiChartPie;
export const FALLBACK_CATEGORY_COLOR = '#9a8f82';

export const TODAY = new Date();

export function formatDay(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${date.getFullYear()}-${month}-${day}`;
}

export function toUnixSeconds(date: Date): number {
    return Math.floor(date.getTime() / 1000);
}

export function endOfDayUnix(date: Date): number {
    return toUnixSeconds(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) - 1;
}

export function monthStart(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function monthEndUnix(date: Date): number {
    return endOfDayUnix(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

export function startOfWeek(date: Date): Date {
    const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const offset = (result.getDay() + 6) % 7;
    result.setDate(result.getDate() - offset);

    return result;
}

export type PeriodKind = 'today' | 'week' | 'month' | 'year';

export function getPeriodRange(kind: PeriodKind): { startTime: number; endTime: number } {
    if (kind === 'today') {
        return { startTime: toUnixSeconds(new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate())), endTime: endOfDayUnix(TODAY) };
    }

    if (kind === 'week') {
        const start = startOfWeek(TODAY);

        return {
            startTime: toUnixSeconds(start),
            endTime: endOfDayUnix(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)),
        };
    }

    if (kind === 'month') {
        return { startTime: toUnixSeconds(monthStart(TODAY)), endTime: monthEndUnix(TODAY) };
    }

    return {
        startTime: toUnixSeconds(new Date(TODAY.getFullYear(), 0, 1)),
        endTime: endOfDayUnix(new Date(TODAY.getFullYear(), 11, 31)),
    };
}

export const DATE_RANGE_TYPE = {
    all: 0,
    today: 1,
    week: 5,
    month: 7,
    year: 9,
    custom: 255,
} as const;

export const OVERVIEW_TRANSACTION_TYPE = {
    income: 2,
    expense: 3,
} as const;

function buildTransactionListQuery(params: Record<string, string | number | string[] | undefined>): string {
    const query = new URLSearchParams();

    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === '') {
            continue;
        }
        query.set(key, Array.isArray(value) ? value.join(',') : String(value));
    }

    return query.toString();
}

export function periodTransactionListUrl(kind: PeriodKind): string {
    const range = getPeriodRange(kind);

    return `/transaction/list?${buildTransactionListQuery({
        dateType: DATE_RANGE_TYPE[kind],
        minTime: range.startTime,
        maxTime: range.endTime,
    })}`;
}

export function categoryTransactionListUrl(categoryId: string, kind: 'month' | 'year' = 'month'): string {
    const range = getPeriodRange(kind);

    return `/transaction/list?${buildTransactionListQuery({
        type: OVERVIEW_TRANSACTION_TYPE.expense,
        dateType: DATE_RANGE_TYPE[kind],
        minTime: range.startTime,
        maxTime: range.endTime,
        categoryIds: [categoryId],
    })}`;
}

export function dayTransactionListUrl(date: string, type: number = OVERVIEW_TRANSACTION_TYPE.expense): string {
    const [year, month, day] = date.split('-').map(Number);
    const startTime = toUnixSeconds(new Date(year, month - 1, day));
    const endTime = endOfDayUnix(new Date(year, month - 1, day));

    return `/transaction/list?${buildTransactionListQuery({
        type,
        dateType: DATE_RANGE_TYPE.custom,
        minTime: startTime,
        maxTime: endTime,
    })}`;
}

export function monthKeyRange(key: string): { startTime: number; endTime: number } {
    const [year, month] = key.split('-').map(Number);
    const startTime = toUnixSeconds(new Date(year, month - 1, 1));
    const endTime = endOfDayUnix(new Date(year, month, 0));

    return { startTime, endTime };
}

export function monthlyTransactionListUrl(key: string, type?: number): string {
    const { startTime, endTime } = monthKeyRange(key);

    return `/transaction/list?${buildTransactionListQuery({
        type,
        dateType: DATE_RANGE_TYPE.custom,
        minTime: startTime,
        maxTime: endTime,
    })}`;
}

export function sumAmounts(
    amounts: TransactionAmountsResponseItemAmountInfo[] | undefined,
): { income: number; expense: number } {
    return {
        income: sumCents((amounts ?? []).map((amount) => amount.incomeAmount)),
        expense: sumCents((amounts ?? []).map((amount) => amount.expenseAmount)),
    };
}

let categoriesPromise: Promise<Record<number, TransactionCategoryInfoResponse[]>> | null = null;

export function fetchTransactionCategories(): Promise<Record<number, TransactionCategoryInfoResponse[]>> {
    if (!categoriesPromise) {
        categoriesPromise = request<Record<number, TransactionCategoryInfoResponse[]>>(
            'get',
            'v1/transaction/categories/list.json',
        ).catch((error) => {
            categoriesPromise = null;
            throw error;
        });
    }

    return categoriesPromise;
}

export interface CategoryInfo {
    id: string;
    name: string;
    icon: string;
    color: string;
    parentId: string;
    type: number;
    displayOrder: number;
}

export function flattenCategories(
    list: Record<number, TransactionCategoryInfoResponse[]> | null,
): Map<string, CategoryInfo> {
    const map = new Map<string, CategoryInfo>();

    for (const categories of Object.values(list ?? {})) {
        for (const category of categories ?? []) {
            map.set(category.id, {
                id: category.id,
                name: category.name,
                icon: category.icon,
                color: category.color,
                parentId: category.parentId,
                type: category.type,
                displayOrder: category.displayOrder,
            });

            for (const subCategory of category.subCategories ?? []) {
                map.set(subCategory.id, {
                    id: subCategory.id,
                    name: subCategory.name,
                    icon: subCategory.icon,
                    color: subCategory.color,
                    parentId: subCategory.parentId,
                    type: subCategory.type,
                    displayOrder: subCategory.displayOrder,
                });
            }
        }
    }

    return map;
}

let accountsPromise: Promise<AccountInfoResponse[]> | null = null;

export function fetchAccounts(): Promise<AccountInfoResponse[]> {
    if (!accountsPromise) {
        accountsPromise = request<AccountInfoResponse[]>('get', 'v1/accounts/list.json?visible_only=true').catch((error) => {
            accountsPromise = null;
            throw error;
        });
    }

    return accountsPromise;
}

export interface Loadable<T> {
    data: T | null;
    loading: boolean;
    error: string | null;
    reload: () => void;
}

export function useApiData<T>(loader: () => Promise<T>, deps: readonly unknown[]): Loadable<T> {
    const [data, setData] = useState<T | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadCount, setReloadCount] = useState(0);

    const reload = useCallback(() => {
        setReloadCount((count) => count + 1);
    }, []);

    useEffect(() => {
        let cancelled = false;

        setLoading(true);
        setError(null);

        loader()
            .then((result) => {
                if (!cancelled) {
                    setData(result);
                    setLoading(false);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setError('Unable to load data');
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [reloadCount, ...deps]);

    return { data, loading, error, reload };
}

export interface MonthOverviewData {
    monthLabel: string;
    income: number;
    expense: number;
}

export function useMonthOverview(): Loadable<MonthOverviewData> {
    return useApiData<MonthOverviewData>(async () => {
        const result = await getTransactionAmounts({
            ranges: [{ name: 'thisMonth', startTime: toUnixSeconds(monthStart(TODAY)), endTime: monthEndUnix(TODAY) }],
            useTransactionTimezone: true,
        });
        const totals = sumAmounts(result['thisMonth']?.amounts);
        const monthLabel = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long' }).format(TODAY);

        return { monthLabel, income: totals.income, expense: totals.expense };
    }, []);
}

export function useMonthProgress(): Loadable<{ expense: number; lastMonthExpense: number }> {
    return useApiData(async () => {
        const result = await getTransactionAmounts({
            ranges: [
                { name: 'thisMonth', startTime: toUnixSeconds(monthStart(TODAY)), endTime: monthEndUnix(TODAY) },
                {
                    name: 'lastMonth',
                    startTime: toUnixSeconds(new Date(TODAY.getFullYear(), TODAY.getMonth() - 1, 1)),
                    endTime: endOfDayUnix(new Date(TODAY.getFullYear(), TODAY.getMonth(), 0)),
                },
            ],
            useTransactionTimezone: true,
        });

        return {
            expense: sumAmounts(result.thisMonth?.amounts).expense,
            lastMonthExpense: sumAmounts(result.lastMonth?.amounts).expense,
        };
    }, []);
}

export interface AssetSummaryData {
    accountCount: number;
    totalAssets: number;
    totalLiabilities: number;
    netAssets: number;
}

// Mirrors getExchangedAmountByRate: `rate` is the currency amount per base unit,
// so converting is amount * (toRate / fromRate). Backend amounts are integer
// cents, so the result is truncated back to cents like the original app does.
function convertCentsToCurrency(
    amountCents: number,
    fromCurrency: string,
    toCurrency: string,
    rateMap: Map<string, number>,
): number | null {
    if (amountCents === 0) {
        return 0;
    }

    if (fromCurrency === toCurrency) {
        return amountCents;
    }

    const fromRate = rateMap.get(fromCurrency);
    const toRate = rateMap.get(toCurrency);

    if (!fromRate || !toRate) {
        return null;
    }

    return new Decimal(amountCents).times(toRate).dividedBy(fromRate).trunc().toNumber();
}

export function useAssetSummary(): Loadable<AssetSummaryData> {
    return useApiData<AssetSummaryData>(async () => {
        // Bypass the module-level accounts cache so the widget always reflects
        // balance changes made in the same session.
        const [accounts, exchangeRates] = await Promise.all([
            request<AccountInfoResponse[]>('get', 'v1/accounts/list.json?visible_only=true'),
            getLatestExchangeRates().catch(() => null),
        ]);
        const defaultCurrency = getDefaultCurrency();
        const rateMap = new Map<string, number>();

        for (const exchangeRate of exchangeRates?.exchangeRates ?? []) {
            const rate = Number.parseFloat(exchangeRate.rate);

            if (Number.isFinite(rate) && rate > 0) {
                rateMap.set(exchangeRate.currency, rate);
            }
        }

        // Mirrors overviewAccountFilterInHomePage: ids mapped to true are excluded.
        const excludedAccountIds = getApplicationSettings().overviewAccountFilterInHomePage;
        let totalAssets = 0;
        let totalLiabilities = 0;
        let netAssets = 0;

        const addBalance = (account: AccountInfoResponse): void => {
            const balance = convertCentsToCurrency(countCents(account.balance), account.currency, defaultCurrency, rateMap);

            if (balance === null) {
                return;
            }

            netAssets += balance;

            if (account.isAsset) {
                totalAssets += balance;
            }

            if (account.isLiability) {
                totalLiabilities -= balance;
            }
        };

        for (const account of accounts) {
            if (account.hidden) {
                continue;
            }

            if (account.type === AccountType.MultiSubAccounts.type) {
                for (const subAccount of account.subAccounts ?? []) {
                    if (!subAccount.hidden && !excludedAccountIds[subAccount.id]) {
                        addBalance(subAccount);
                    }
                }
            } else if (account.type === AccountType.SingleAccount.type && !excludedAccountIds[account.id]) {
                addBalance(account);
            }
        }

        return { accountCount: accounts.length, totalAssets, totalLiabilities, netAssets };
    }, []);
}

export function usePeriodOverview(kind: PeriodKind): Loadable<{ income: number; expense: number }> {
    return useApiData(async () => {
        const range = getPeriodRange(kind);
        const result = await getTransactionAmounts({
            ranges: [{ name: kind, ...range }],
            useTransactionTimezone: true,
        });

        return sumAmounts(result[kind]?.amounts);
    }, [kind]);
}

export interface RankingItem {
    id: string;
    name: string;
    amount: number;
    percent: number;
    color: string;
    icon: string;
}

export function useExpenseCategoryRanking(): Loadable<RankingItem[]> {
    return useApiData<RankingItem[]>(async () => {
        const [statistics, categories] = await Promise.all([
            getTransactionStatistics({
                startTime: toUnixSeconds(monthStart(TODAY)),
                endTime: monthEndUnix(TODAY),
                useTransactionTimezone: true,
            }),
            fetchTransactionCategories(),
        ]);

        const categoryMap = flattenCategories(categories);
        const totals = new Map<string, { name: string; color: string; value: number }>();
        let total = 0;

        for (const item of statistics.items) {
            const category = categoryMap.get(item.categoryId);

            if (!category || category.type !== CategoryType.Expense) {
                continue;
            }

            const finalCategory = category.parentId !== '0'
                ? categoryMap.get(category.parentId) ?? category
                : category;
            const amount = sumCents([item.amount]);
            const current = totals.get(finalCategory.id);

            totals.set(finalCategory.id, {
                name: finalCategory.name,
                color: normalizeCssColor(finalCategory.color || FALLBACK_CATEGORY_COLOR),
                value: sumCents([current?.value, amount]),
            });
            total = sumCents([total, amount]);
        }

        return [...totals.entries()]
            .map(([id, item]) => ({
                id,
                name: item.name,
                amount: item.value,
                percent: total > 0 ? (item.value / total) * 100 : 0,
                color: item.color,
                icon: FALLBACK_CATEGORY_ICON,
            }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 3);
    }, []);
}

export interface TrendPoint {
    key: string;
    month: string;
    amount: number;
}

export function useExpenseTrend(months = 12): Loadable<TrendPoint[]> {
    return useApiData<TrendPoint[]>(async () => {
        const start = moment().subtract(months - 1, 'months').startOf('month');
        const end = moment().endOf('month');
        const [trends, categories] = await Promise.all([
            getTransactionStatisticTrends({
                startYearMonth: start.format('YYYY-MM'),
                endYearMonth: end.format('YYYY-MM'),
                useTransactionTimezone: true,
            }),
            fetchTransactionCategories(),
        ]);

        const categoryMap = flattenCategories(categories);
        const expenseByMonth = new Map<string, number>();

        for (const trendItem of trends) {
            const key = `${trendItem.year}-${String(trendItem.month).padStart(2, '0')}`;
            let expense = 0;

            for (const item of trendItem.items) {
                if (categoryMap.get(item.categoryId)?.type !== CategoryType.Expense) {
                    continue;
                }

                expense = sumCents([expense, item.amount]);
            }

            expenseByMonth.set(key, sumCents([expenseByMonth.get(key), expense]));
        }

        const points: TrendPoint[] = [];
        const count = end.diff(start, 'months') + 1;

        for (let index = 0; index < count; index++) {
            const cursor = start.clone().add(index, 'months');

            points.push({
                key: cursor.format('YYYY-MM'),
                month: cursor.format('MMM'),
                amount: expenseByMonth.get(cursor.format('YYYY-MM')) ?? 0,
            });
        }

        return points;
    }, [months]);
}

export interface HeatmapPoint {
    date: string;
    value: number;
}

export function useHeatmapPoints(months = 12): Loadable<HeatmapPoint[]> {
    return useApiData<HeatmapPoint[]>(async () => {
        const startDate = new Date(TODAY.getFullYear(), TODAY.getMonth() - (months - 1), 1);
        const dailyAmounts = await getTransactionDailyAmounts({
            startTime: toUnixSeconds(startDate),
            endTime: endOfDayUnix(TODAY),
            useTransactionTimezone: true,
        });

        return dailyAmounts
            .map((item) => ({ date: item.date, value: sumAmounts(item.amounts).expense }))
            .filter((point) => point.value > 0);
    }, [months]);
}

export interface DailyAmount {
    income: number;
    expense: number;
}

export function useCalendarDailyAmounts(): Loadable<Record<number, DailyAmount>> {
    return useApiData<Record<number, DailyAmount>>(async () => {
        const dailyAmounts = await getTransactionDailyAmounts({
            startTime: toUnixSeconds(monthStart(TODAY)),
            endTime: monthEndUnix(TODAY),
            useTransactionTimezone: true,
        });
        const amounts: Record<number, DailyAmount> = {};

        for (const item of dailyAmounts) {
            const day = Number.parseInt(item.date.slice(8, 10), 10);

            if (!Number.isInteger(day) || day < 1 || day > 31) {
                continue;
            }

            const totals = sumAmounts(item.amounts);
            const current = amounts[day];

            amounts[day] = {
                income: (current?.income ?? 0) + totals.income,
                expense: (current?.expense ?? 0) + totals.expense,
            };
        }

        return amounts;
    }, []);
}

export function useAccountList(): Loadable<AccountInfoResponse[]> {
    return useApiData(fetchAccounts, []);
}

export function useUnreconciledCounts(): Loadable<Record<string, number>> {
    return useApiData(async () => {
        const result = await getUnreconciledTransactionCounts([]);
        const counts: Record<string, number> = {};

        for (const item of result.items) {
            counts[item.accountId] = item.count;
        }

        return counts;
    }, []);
}

export interface AssetTrendPoint {
    key: string;
    value: number;
}

export function useAssetTrend(months = 12): Loadable<AssetTrendPoint[]> {
    return useApiData(async () => {
        const start = new Date(TODAY.getFullYear(), TODAY.getMonth() - (months - 1), 1);
        const items = await getTransactionStatisticAssetTrends({
            startTime: toUnixSeconds(start),
            endTime: endOfDayUnix(TODAY),
        });
        const lastBalances = new Map<string, number>();
        const points: AssetTrendPoint[] = [];

        for (const item of items) {
            for (const accountItem of item.items) {
                lastBalances.set(accountItem.accountId, Number.parseFloat(accountItem.accountClosingBalance) || 0);
            }
            points.push({
                key: `${item.year}-${String(item.month).padStart(2, '0')}`,
                value: [...lastBalances.values()].reduce((sum, value) => sum + value, 0),
            });
        }

        return points;
    }, [months]);
}

export function useRecentTransactions(
    itemCount: number,
    accountIds: string[] = [],
    categoryIds: string[] = [],
    keyword = '',
    tagFilter = '',
    amountFilter = '',
): Loadable<TransactionInfoResponse[]> {
    return useApiData(async () => {
        const start = toUnixSeconds(new Date(TODAY.getFullYear(), TODAY.getMonth() - 2, 1));
        const items = await listAllTransactions({
            startTime: start,
            endTime: endOfDayUnix(TODAY),
            tagFilter: tagFilter || undefined,
            amountFilter: amountFilter || undefined,
        });
        const needle = keyword.trim().toLowerCase();

        return items
            .filter((item) => {
                if (accountIds.length && !accountIds.includes(item.sourceAccountId) && !accountIds.includes(item.destinationAccountId)) {
                    return false;
                }
                if (categoryIds.length && !categoryIds.includes(item.categoryId) && !categoryIds.includes(item.category?.parentId ?? '')) {
                    return false;
                }
                if (needle && !`${item.category?.name ?? ''} ${item.comment ?? ''}`.toLowerCase().includes(needle)) {
                    return false;
                }
                return true;
            })
            .sort((first, second) => second.time - first.time)
            .slice(0, itemCount);
    }, [itemCount, accountIds.join(','), categoryIds.join(','), keyword, tagFilter, amountFilter]);
}

export function isTransferToCategory(item: {
    categoryId: string;
    relatedAccountId?: string;
    relatedAccountType?: number;
    amount: string;
}, categoryMap: Map<string, CategoryInfo>): boolean {
    const category = categoryMap.get(item.categoryId);

    if (category?.type === CategoryType.Transfer) {
        return item.relatedAccountType === TransactionRelatedAccountType.TransferTo;
    }

    return category?.type === CategoryType.Expense;
}

export function isTransferFromCategory(item: {
    categoryId: string;
    relatedAccountId?: string;
    relatedAccountType?: number;
    amount: string;
}, categoryMap: Map<string, CategoryInfo>): boolean {
    const category = categoryMap.get(item.categoryId);

    if (category?.type === CategoryType.Transfer) {
        return item.relatedAccountType === TransactionRelatedAccountType.TransferFrom;
    }

    return category?.type === CategoryType.Income;
}
