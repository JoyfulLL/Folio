import { useCallback, useEffect, useState } from 'react';
import moment from 'moment';
import { mdiChartPie } from '@mdi/js';
import { request } from '@/api/client';
import {
    getTransactionAmounts,
    getTransactionDailyAmounts,
    getTransactionStatistics,
    getTransactionStatisticTrends,
} from '@/api/transactions';
import type {
    AccountInfoResponse,
    TransactionAmountsResponseItemAmountInfo,
    TransactionCategoryInfoResponse,
} from '@/api/types';
import { CategoryType } from '@/core/category';
import { TransactionRelatedAccountType } from '@/core/transaction';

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

export function sumAmounts(
    amounts: TransactionAmountsResponseItemAmountInfo[] | undefined,
): { income: number; expense: number } {
    let income = 0;
    let expense = 0;

    for (const amount of amounts ?? []) {
        income += Number.parseFloat(amount.incomeAmount) || 0;
        expense += Number.parseFloat(amount.expenseAmount) || 0;
    }

    return { income, expense };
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
        // eslint-disable-next-line react-hooks/exhaustive-deps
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

export interface AssetSummaryData {
    accountCount: number;
    totalAssets: number;
    totalLiabilities: number;
    netAssets: number;
}

export function useAssetSummary(): Loadable<AssetSummaryData> {
    return useApiData<AssetSummaryData>(async () => {
        const accounts = await fetchAccounts();
        let totalAssets = 0;
        let totalLiabilities = 0;
        let netAssets = 0;

        for (const account of accounts) {
            const balance = Number.parseFloat(account.balance) || 0;

            if (account.isAsset) {
                totalAssets += balance;
            }

            if (account.isLiability) {
                totalLiabilities += -balance;
            }

            netAssets += balance;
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
            let category = categoryMap.get(item.categoryId);
            const rawAmount = Number.parseFloat(item.amount) || 0;
            const isExpense = category ? category.type === CategoryType.Expense : rawAmount < 0;

            if (!isExpense || rawAmount >= 0) {
                continue;
            }

            if (category && category.parentId !== '0') {
                category = categoryMap.get(category.parentId) ?? category;
            }

            const key = category?.id ?? item.categoryId;
            const amount = -rawAmount;
            const current = totals.get(key);

            totals.set(key, {
                name: category?.name ?? 'Unknown',
                color: category?.color ? `#${category.color}` : FALLBACK_CATEGORY_COLOR,
                value: (current?.value ?? 0) + amount,
            });
            total += amount;
        }

        return [...totals.entries()]
            .map(([id, item]) => ({
                name: item.name,
                amount: item.value,
                percent: total > 0 ? (item.value / total) * 100 : 0,
                color: item.color,
                icon: FALLBACK_CATEGORY_ICON,
                id,
            }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 3)
            .map(({ id: _id, ...item }) => item);
    }, []);
}

export interface TrendPoint {
    month: string;
    amount: number;
}

export function useExpenseTrend(months = 12): Loadable<TrendPoint[]> {
    return useApiData<TrendPoint[]>(async () => {
        const start = moment().subtract(months - 1, 'months').startOf('month');
        const end = moment().endOf('month');
        const trends = await getTransactionStatisticTrends({
            startYearMonth: start.format('YYYYMM'),
            endYearMonth: end.format('YYYYMM'),
            useTransactionTimezone: true,
        });

        const expenseByMonth = new Map<string, number>();

        for (const trendItem of trends) {
            const key = `${trendItem.year}-${String(trendItem.month).padStart(2, '0')}`;
            let expense = 0;

            for (const item of trendItem.items) {
                const amount = Number.parseFloat(item.amount) || 0;

                if (amount < 0) {
                    expense += -amount;
                }
            }

            expenseByMonth.set(key, (expenseByMonth.get(key) ?? 0) + expense);
        }

        const points: TrendPoint[] = [];
        const count = end.diff(start, 'months') + 1;

        for (let index = 0; index < count; index++) {
            const cursor = start.clone().add(index, 'months');

            points.push({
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
            endTime: endOfDayUnix(TODAY),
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
