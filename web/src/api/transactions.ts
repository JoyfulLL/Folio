import { request, uploadRequest } from './client';
import type {
    TransactionAmountsResponseItem,
    TransactionDailyAmountsResponseItem,
    TransactionInfoPageWrapperResponse,
    TransactionInfoResponse,
    TransactionPictureInfoBasicResponse,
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

/**
 * Payload for the add/modify endpoints. The Go request structs decode
 * `sourceAmount`/`destinationAmount` as JSON numbers (int64 cents), while ids
 * are JSON strings (`json:",string"`), unlike `TransactionCreateRequest` which
 * is used by the CSV import flow.
 */
export interface TransactionMutationRequest {
    type: number;
    categoryId: string;
    time: number;
    utcOffset: number;
    sourceAccountId: string;
    destinationAccountId: string;
    sourceAmount: number;
    destinationAmount: number;
    hideAmount: boolean;
    tagIds: string[];
    pictureIds: string[];
    comment: string;
    geoLocation?: { latitude: number; longitude: number };
    clientSessionId: string;
}

export interface TransactionMutationModifyRequest extends Omit<TransactionMutationRequest, 'clientSessionId'> {
    id: string;
}

export interface TransactionAllListRequest {
    startTime: number;
    endTime: number;
    withPictures?: boolean;
    tagFilter?: string;
    amountFilter?: string;
}

export function listAllTransactions(req: TransactionAllListRequest): Promise<TransactionInfoResponse[]> {
    const params: Record<string, string | number | boolean> = {
        start_time: req.startTime,
        end_time: req.endTime,
        trim_account: false,
        trim_category: false,
        trim_tag: false,
        with_pictures: !!req.withPictures,
    };
    if (req.tagFilter) {
        params.tag_filter = req.tagFilter;
    }
    if (req.amountFilter) {
        params.amount_filter = req.amountFilter;
    }
    return request<TransactionInfoResponse[]>('get', 'v1/transactions/list/all.json', params);
}

export function listTransactions(req: TransactionListRequest): Promise<TransactionInfoPageWrapperResponse> {
    const params: Record<string, string | number | boolean> = {
        max_time: req.maxTime,
        min_time: req.minTime,
        count: req.count,
        // The desktop table and gallery render the embedded category/account/tag
        // objects directly. Unlike the original Vue app (which re-hydrated trimmed
        // ids from its stores), React has no such hydration step, so ask the
        // backend for the full objects instead of id-only trimmed references.
        trim_account: false,
        trim_category: false,
        trim_tag: false,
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

export interface TransactionMonthListRequest {
    year: number;
    month: number; // 1-based
    type?: number;
    categoryIds?: string[];
    accountIds?: string[];
    tagFilter?: string;
    amountFilter?: string;
    keyword?: string;
    matchMode?: number;
    withPictures?: boolean;
}

export function listTransactionsByMonth(req: TransactionMonthListRequest): Promise<TransactionInfoPageWrapperResponse> {
    const params: Record<string, string | number | boolean> = {
        year: req.year,
        month: req.month,
        trim_account: false,
        trim_category: false,
        trim_tag: false,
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

    return request<TransactionInfoPageWrapperResponse>('get', 'v1/transactions/list/by_month.json', params);
}

export function getTransaction(id: string, withPictures = false): Promise<TransactionInfoResponse> {
    return request<TransactionInfoResponse>(
        'get',
        `v1/transactions/get.json?id=${id}&with_pictures=${withPictures}&trim_account=false&trim_category=false&trim_tag=false`,
    );
}

export function addTransaction(data: TransactionMutationRequest): Promise<TransactionInfoResponse> {
    return request<TransactionInfoResponse>('post', 'v1/transactions/add.json', data);
}

// Mirrors the original Vue app (src/lib/services.ts): the picture file is the
// multipart field "picture" of v1/transaction/pictures/upload.json and the
// response carries the picture id plus the GET /pictures/:file URL with the
// server-generated scoped token (`originalUrl`).
export function uploadTransactionPicture(pictureFile: File, clientSessionId?: string): Promise<TransactionPictureInfoBasicResponse> {
    const formData = new FormData();
    formData.append('picture', pictureFile);

    if (clientSessionId) {
        formData.append('clientSessionId', clientSessionId);
    }

    return uploadRequest<TransactionPictureInfoBasicResponse>('v1/transaction/pictures/upload.json', formData);
}

export function removeUnusedTransactionPicture(id: string): Promise<boolean> {
    return request<boolean>('post', 'v1/transaction/pictures/remove_unused.json', { id });
}

export function modifyTransaction(data: TransactionMutationModifyRequest): Promise<TransactionInfoResponse> {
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
    keyword?: string;
    matchMode?: number;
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

    if (req.keyword) {
        params.keyword = req.keyword;
    }

    if (req.matchMode !== undefined) {
        params.match_mode = req.matchMode;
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

export interface TransactionReconciliationStatementItem extends TransactionInfoResponse {
    readonly accountOpeningBalance: string;
    readonly accountClosingBalance: string;
}

export interface TransactionReconciliationStatementResponse {
    readonly transactions: TransactionReconciliationStatementItem[];
    readonly totalInflows: string;
    readonly totalOutflows: string;
    readonly openingBalance: string;
    readonly closingBalance: string;
}

export function getReconciliationStatements(req: {
    accountId: string;
    startTime: number;
    endTime: number;
}): Promise<TransactionReconciliationStatementResponse> {
    return request<TransactionReconciliationStatementResponse>('get', 'v1/transactions/reconciliation_statements.json', {
        account_id: req.accountId,
        start_time: req.startTime,
        end_time: req.endTime,
    });
}

export function getUnreconciledTransactionCounts(
    accountIds: string[],
): Promise<{ items: Array<{ accountId: string; count: number }> }> {
    return request<{ items: Array<{ accountId: string; count: number }> }>(
        'get',
        'v1/transactions/unreconciled_transaction_counts.json',
        { account_ids: accountIds.join(',') },
    );
}

export function moveAllTransactionsBetweenAccounts(req: {
    fromAccountId: string;
    toAccountId: string;
}): Promise<boolean> {
    return request<boolean>('post', 'v1/transactions/move/all.json', req);
}

export interface ParsedImportTransactions {
    items: import('@/models/imported_transaction').ImportTransactionResponse[];
    totalCount: number;
}

export interface ParseImportTransactionsRequest {
    fileType: string;
    file: File;
    fileEncoding?: string;
    options?: Record<string, boolean>;
    aiPrompt?: string;
    columnMapping?: Record<string | number, number>;
    transactionTypeMapping?: Record<string, number>;
    hasHeaderLine?: boolean;
    timeFormat?: string;
    timezoneFormat?: string;
    amountDecimalSeparator?: string;
    amountDigitGroupingSymbol?: string;
    geoSeparator?: string;
    geoOrder?: string;
    tagSeparator?: string;
}

export function parseImportCustomFile(req: {
    fileType: string;
    file: File;
    fileEncoding?: string;
}): Promise<string[][]> {
    const formData = new FormData();
    formData.append('fileType', req.fileType);
    if (req.fileEncoding) {
        formData.append('fileEncoding', req.fileEncoding);
    }
    formData.append('file', req.file);
    return uploadRequest<string[][]>('v1/transactions/parse_custom_file.json', formData, { timeout: 120000 });
}

export function parseImportTransactions(req: ParseImportTransactionsRequest): Promise<ParsedImportTransactions> {
    const formData = new FormData();
    formData.append('fileType', req.fileType);

    if (req.fileEncoding) {
        formData.append('fileEncoding', req.fileEncoding);
    }
    if (req.options) {
        const enabled = Object.entries(req.options)
            .filter(([, value]) => value)
            .map(([key]) => key);
        if (enabled.length > 0) {
            formData.append('options', enabled.join(','));
        }
    }
    if (req.aiPrompt) {
        formData.append('aiPrompt', req.aiPrompt);
    }
    if (req.columnMapping) {
        formData.append('columnMapping', JSON.stringify(req.columnMapping));
    }
    if (req.transactionTypeMapping) {
        formData.append('transactionTypeMapping', JSON.stringify(req.transactionTypeMapping));
    }
    if (req.hasHeaderLine !== undefined) {
        formData.append('hasHeaderLine', req.hasHeaderLine ? 'true' : 'false');
    }
    if (req.timeFormat) {
        formData.append('timeFormat', req.timeFormat);
    }
    if (req.timezoneFormat) {
        formData.append('timezoneFormat', req.timezoneFormat);
    }
    if (req.amountDecimalSeparator) {
        formData.append('amountDecimalSeparator', req.amountDecimalSeparator);
    }
    if (req.amountDigitGroupingSymbol) {
        formData.append('amountDigitGroupingSymbol', req.amountDigitGroupingSymbol);
    }
    if (req.geoSeparator) {
        formData.append('geoSeparator', req.geoSeparator);
    }
    if (req.geoOrder) {
        formData.append('geoOrder', req.geoOrder);
    }
    if (req.tagSeparator) {
        formData.append('tagSeparator', req.tagSeparator);
    }

    formData.append('file', req.file);

    return uploadRequest<ParsedImportTransactions>('v1/transactions/parse_import.json', formData, { timeout: 120000 });
}

/** The import endpoint accepts numeric amounts (unlike add/modify, which quote them as strings). */
export type TransactionImportRequestItem = Omit<TransactionCreateRequest, 'sourceAmount' | 'destinationAmount'> & {
    sourceAmount: string | number;
    destinationAmount: string | number;
};

export function importTransactions(req: {
    transactions: TransactionImportRequestItem[];
    clientSessionId: string;
}): Promise<{ finished: boolean; importedCount: number; totalCount: number }> {
    return request<{ finished: boolean; importedCount: number; totalCount: number }>(
        'post',
        'v1/transactions/import.json',
        req,
        { timeout: 600000 },
    );
}

export function getAllTransactions(req: { startTime: number; endTime: number }): Promise<TransactionInfoResponse[]> {
    return request<TransactionInfoResponse[]>('get', 'v1/transactions/list/all.json', {
        start_time: req.startTime,
        end_time: req.endTime,
        trim_account: true,
        trim_category: true,
        trim_tag: true,
    });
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
