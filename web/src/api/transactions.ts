import { request } from './client';
import type {
    TransactionAmountsResponseItem,
    TransactionDailyAmountsResponseItem,
    TransactionInfoPageWrapperResponse,
    TransactionInfoResponse,
    TransactionStatisticResponse,
    TransactionStatisticTrendsResponseItem,
} from './types';

export interface TransactionListRequest {
    maxTime: number;
    minTime: number;
    type?: number;
    categoryIds?: string[];
    accountIds?: string[];
    tagFilter?: string;
    amountFilter?: string;
    keyword?: string;
    matchMode?: number;
    mustHavePictures?: boolean;
    count: number;
    page?: number;
    withCount?: boolean;
    withPictures?: boolean;
}

export interface TransactionCreateRequest {
    type: number;
    categoryId: string;
    time: number;
    utcOffset: number;
    sourceAccountId: string;
    destinationAccountId: string;
    sourceAmount: string;
    destinationAmount: string;
    hideAmount: boolean;
    tagIds: string[];
    pictureIds: string[];
    comment: string;
    clientSessionId: string;
}

export interface TransactionModifyRequest extends TransactionCreateRequest {
    id: string;
}

export function listTransactions(req: TransactionListRequest): Promise<TransactionInfoPageWrapperResponse> {
    const params: Record<string, string | number | boolean> = {
        max_time: req.maxTime,
        min_time: req.minTime,
        count: req.count,
        trim_account: true,
        trim_category: true,
        trim_tag: true,
        with_count: !!req.withCount,
        with_pictures: !!req.withPictures,
    };

    if (typeof req.type === 'number') {
        params.type = req.type;
    }

    if (req.categoryIds && req.categoryIds.length > 0) {
        params.category_ids = req.categoryIds.join(',');
    }

    if (req.accountIds && req.accountIds.length > 0) {
        params.account_ids = req.accountIds.join(',');
    }

    if (req.tagFilter) {
        params.tag_filter = req.tagFilter;
    }

    if (req.amountFilter) {
        params.amount_filter = req.amountFilter;
    }

    if (req.keyword) {
        params.keyword = req.keyword;
        params.match_mode = req.matchMode ?? 0;
    }

    if (req.mustHavePictures) {
        params.must_have_pictures = true;
    }

    if (typeof req.page === 'number') {
        params.page = req.page;
    }

    return request<TransactionInfoPageWrapperResponse>('get', 'v1/transactions/list.json', params);
}

export function getTransaction(id: string, withPictures = false): Promise<TransactionInfoResponse> {
    return request<TransactionInfoResponse>(
        'get',
        `v1/transactions/get.json?id=${id}&with_pictures=${withPictures}&trim_account=true&trim_category=true&trim_tag=true`,
    );
}

export function addTransaction(data: TransactionCreateRequest): Promise<TransactionInfoResponse> {
    return request<TransactionInfoResponse>('post', 'v1/transactions/add.json', data);
}

export function modifyTransaction(data: TransactionModifyRequest): Promise<TransactionInfoResponse> {
    return request<TransactionInfoResponse>('post', 'v1/transactions/modify.json', data);
}

export function deleteTransaction(id: string): Promise<boolean> {
    return request<boolean>('post', 'v1/transactions/delete.json', { id });
}

export interface TransactionAmountsRangeItem {
    name: string;
    startTime: number;
    endTime: number;
}

export interface TransactionAmountsRequest {
    ranges: TransactionAmountsRangeItem[];
    useTransactionTimezone?: boolean;
    tagFilter?: string;
    excludeAccountIds?: string[];
    excludeCategoryIds?: string[];
}

export function getTransactionAmounts(
    req: TransactionAmountsRequest,
): Promise<Record<string, TransactionAmountsResponseItem>> {
    const params: Record<string, string | number | boolean> = {
        query: req.ranges.map((range) => `${range.name}_${range.startTime}_${range.endTime}`).join('|'),
        use_transaction_timezone: !!req.useTransactionTimezone,
    };

    if (req.tagFilter) {
        params.tag_filter = req.tagFilter;
    }

    if (req.excludeAccountIds && req.excludeAccountIds.length > 0) {
        params.exclude_account_ids = req.excludeAccountIds.join(',');
    }

    if (req.excludeCategoryIds && req.excludeCategoryIds.length > 0) {
        params.exclude_category_ids = req.excludeCategoryIds.join(',');
    }

    return request<Record<string, TransactionAmountsResponseItem>>('get', 'v1/transactions/amounts.json', params);
}

export function getTransactionDailyAmounts(req: {
    startTime: number;
    endTime: number;
    useTransactionTimezone?: boolean;
    excludeAccountIds?: string[];
    excludeCategoryIds?: string[];
    tagFilter?: string;
}): Promise<TransactionDailyAmountsResponseItem[]> {
    const params: Record<string, string | number | boolean> = {
        start_time: req.startTime,
        end_time: req.endTime,
        use_transaction_timezone: !!req.useTransactionTimezone,
    };

    if (req.excludeAccountIds && req.excludeAccountIds.length > 0) {
        params.exclude_account_ids = req.excludeAccountIds.join(',');
    }

    if (req.excludeCategoryIds && req.excludeCategoryIds.length > 0) {
        params.exclude_category_ids = req.excludeCategoryIds.join(',');
    }

    if (req.tagFilter) {
        params.tag_filter = req.tagFilter;
    }

    return request<TransactionDailyAmountsResponseItem[]>('get', 'v1/transactions/amounts/daily.json', params);
}

export interface TransactionStatisticRequest {
    startTime: number;
    endTime: number;
    useTransactionTimezone?: boolean;
    type?: number;
    categoryIds?: string[];
    accountIds?: string[];
    relatedAccountType?: number;
    tagFilter?: string;
    groupBy?: number;
}

export function getTransactionStatistics(req: TransactionStatisticRequest): Promise<TransactionStatisticResponse> {
    const params: Record<string, string | number | boolean> = {
        start_time: req.startTime,
        end_time: req.endTime,
        use_transaction_timezone: !!req.useTransactionTimezone,
    };

    if (req.type !== undefined) {
        params.type = req.type;
    }

    if (req.categoryIds && req.categoryIds.length > 0) {
        params.category_ids = req.categoryIds.join(',');
    }

    if (req.accountIds && req.accountIds.length > 0) {
        params.account_ids = req.accountIds.join(',');
    }

    if (req.relatedAccountType !== undefined) {
        params.related_account_type = req.relatedAccountType;
    }

    if (req.tagFilter) {
        params.tag_filter = req.tagFilter;
    }

    if (req.groupBy !== undefined) {
        params.group_by = req.groupBy;
    }

    return request<TransactionStatisticResponse>('get', 'v1/transactions/statistics.json', params);
}

export interface TransactionStatisticTrendsRequest {
    startYearMonth?: string;
    endYearMonth?: string;
    useTransactionTimezone?: boolean;
    tagFilter?: string;
    keyword?: string;
    matchMode?: number;
}

export function getTransactionStatisticTrends(
    req: TransactionStatisticTrendsRequest,
): Promise<TransactionStatisticTrendsResponseItem[]> {
    const params: Record<string, string | number | boolean> = {
        use_transaction_timezone: !!req.useTransactionTimezone,
    };

    if (req.startYearMonth) {
        params.start_year_month = req.startYearMonth;
    }

    if (req.endYearMonth) {
        params.end_year_month = req.endYearMonth;
    }

    if (req.tagFilter) {
        params.tag_filter = req.tagFilter;
    }

    if (req.keyword) {
        params.keyword = req.keyword;
        params.match_mode = req.matchMode ?? 0;
    }

    return request<TransactionStatisticTrendsResponseItem[]>('get', 'v1/transactions/statistics/trends.json', params);
}

export interface TransactionStatisticAssetTrendsResponseDataItem {
    readonly accountId: string;
    readonly accountOpeningBalance: string;
    readonly accountClosingBalance: string;
}

export interface TransactionStatisticAssetTrendsResponseItem {
    readonly year: number;
    readonly month: number; // 1-based
    readonly day: number;
    readonly items: TransactionStatisticAssetTrendsResponseDataItem[];
}

export function getTransactionStatisticAssetTrends(req: {
    startTime?: number;
    endTime?: number;
}): Promise<TransactionStatisticAssetTrendsResponseItem[]> {
    const params: Record<string, number> = {};

    if (req.startTime !== undefined && req.startTime > 0) {
        params.start_time = req.startTime;
    }

    if (req.endTime !== undefined && req.endTime > 0) {
        params.end_time = req.endTime;
    }

    return request<TransactionStatisticAssetTrendsResponseItem[]>(
        'get',
        'v1/transactions/statistics/asset_trends.json',
        params,
    );
}
