import axios, { type AxiosError } from 'axios';
import { ApiError, request } from './client';
import { getBasePath } from '@/lib/web';
import { useAuthStore } from '@/stores/auth';

// Types ported from src/models/two_factor.ts, src/models/data_management.ts,
// src/models/user_app_cloud_setting.ts and src/core/setting.ts (original Vue app).

// ---- Two-factor authentication ----

export interface TwoFactorStatusResponse {
    readonly enable: boolean;
    readonly createdAt?: number;
}

export interface TwoFactorEnableResponse {
    readonly secret: string;
    readonly qrcode: string;
}

export interface TwoFactorEnableConfirmRequest {
    readonly secret: string;
    readonly passcode: string;
}

export interface TwoFactorEnableConfirmResponse {
    readonly token?: string;
    readonly recoveryCodes: string[];
}

export interface TwoFactorDisableRequest {
    readonly password?: string;
}

export interface TwoFactorRegenerateRecoveryCodeRequest {
    readonly password?: string;
}

// ---- Data statistics ----

export interface DataStatisticsResponse {
    readonly totalAccountCount: string;
    readonly totalTransactionCategoryCount: string;
    readonly totalTransactionTagCount: string;
    readonly totalTransactionCount: string;
    readonly totalTransactionPictureCount: string;
    readonly totalExplorationCount: string;
    readonly totalTransactionTemplateCount: string;
    readonly totalScheduledTransactionCount: string;
    readonly totalCustomIconCount: string;
    readonly totalImportPresetCount: string;
}

// ---- Data clearing ----

export interface ClearDataRequest {
    readonly password: string;
}

export interface ClearAccountTransactionsRequest {
    readonly accountId: string;
    readonly password: string;
}

// ---- Application cloud settings ----

export interface ApplicationCloudSetting {
    readonly settingKey: string;
    readonly settingValue: string;
}

export interface UserApplicationCloudSettingsUpdateRequest {
    readonly settings: ApplicationCloudSetting[];
    readonly fullUpdate: boolean;
}

export function twoFactorStatus(): Promise<TwoFactorStatusResponse> {
    return request<TwoFactorStatusResponse>('get', 'v1/users/2fa/status.json');
}

export function twoFactorEnableRequest(): Promise<TwoFactorEnableResponse> {
    return request<TwoFactorEnableResponse>('post', 'v1/users/2fa/enable/request.json');
}

export function twoFactorEnableConfirm(req: TwoFactorEnableConfirmRequest): Promise<TwoFactorEnableConfirmResponse> {
    return request<TwoFactorEnableConfirmResponse>('post', 'v1/users/2fa/enable/confirm.json', req);
}

export function twoFactorDisable(req: TwoFactorDisableRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/users/2fa/disable.json', req);
}

export function twoFactorRecoveryRegenerate(
    req: TwoFactorRegenerateRecoveryCodeRequest,
): Promise<TwoFactorEnableConfirmResponse> {
    return request<TwoFactorEnableConfirmResponse>('post', 'v1/users/2fa/recovery/regenerate.json', req);
}

export function getDataStatistics(): Promise<DataStatisticsResponse> {
    return request<DataStatisticsResponse>('get', 'v1/data/statistics.json');
}

const EXPORT_DATA_DEFAULT_PARAMS =
    'max_time=0&min_time=0&type=0&category_ids=&account_ids=&tag_filter=&amount_filter=&keyword=&match_mode=0';
const EXPORT_DATA_TIMEOUT = 600000;

export async function exportData(format: 'csv' | 'tsv'): Promise<Blob> {
    const token = useAuthStore.getState().token;

    try {
        const response = await axios.get<Blob>(`${getBasePath()}/api/v1/data/export.${format}?${EXPORT_DATA_DEFAULT_PARAMS}`, {
            responseType: 'blob',
            timeout: EXPORT_DATA_TIMEOUT,
            headers: {
                'Accept-Language': 'en',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        });

        return response.data;
    } catch (error) {
        throw await normalizeBlobRequestError(error);
    }
}

async function normalizeBlobRequestError(error: unknown): Promise<ApiError> {
    if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError<Blob>;

        if (axiosError.response?.data) {
            try {
                const text = await axiosError.response.data.text();
                const parsed: unknown = JSON.parse(text);

                if (parsed && typeof parsed === 'object' && 'errorCode' in parsed && 'errorMessage' in parsed) {
                    const errorCode = (parsed as { errorCode: number }).errorCode;
                    const errorMessage = (parsed as { errorMessage: string }).errorMessage;
                    return new ApiError(errorCode, errorMessage);
                }
            } catch {
                // fall through to generic error below
            }
        }
    }

    return new ApiError(-1, error instanceof Error ? error.message : 'Unknown error');
}

const CLEAR_DATA_TIMEOUT = 600000;

export function clearAllData(req: ClearDataRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/data/clear/all.json', req, { timeout: CLEAR_DATA_TIMEOUT });
}

export function clearTransactions(req: ClearDataRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/data/clear/transactions.json', req, { timeout: CLEAR_DATA_TIMEOUT });
}

export function clearTransactionsByAccount(req: ClearAccountTransactionsRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/data/clear/transactions/by_account.json', req, { timeout: CLEAR_DATA_TIMEOUT });
}

export function getCloudSettings(): Promise<ApplicationCloudSetting[] | false> {
    return request<ApplicationCloudSetting[] | false>('get', 'v1/users/settings/cloud/get.json');
}

export function updateCloudSettings(req: UserApplicationCloudSettingsUpdateRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/users/settings/cloud/update.json', req);
}

export function disableCloudSettings(): Promise<boolean> {
    return request<boolean>('post', 'v1/users/settings/cloud/disable.json');
}
