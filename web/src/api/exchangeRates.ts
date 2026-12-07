import { request } from './client';

// Types ported from src/models/exchange_rate.ts (original Vue app).

export interface LatestExchangeRate {
    readonly currency: string;
    readonly rate: string;
}

export interface LatestExchangeRateResponse {
    readonly dataSource: string;
    readonly referenceUrl: string;
    updateTime: number;
    readonly baseCurrency: string;
    readonly exchangeRates: LatestExchangeRate[];
}

export interface UserCustomExchangeRateUpdateRequest {
    readonly currency: string;
    readonly rate: string;
}

export interface UserCustomExchangeRateUpdateResponse extends LatestExchangeRate {
    readonly updateTime: number;
}

export interface UserCustomExchangeRateDeleteRequest {
    readonly currency: string;
}

export function getLatestExchangeRates(): Promise<LatestExchangeRateResponse> {
    return request<LatestExchangeRateResponse>('get', 'v1/exchange_rates/latest.json');
}

export function updateUserCustomExchangeRate(
    req: UserCustomExchangeRateUpdateRequest,
): Promise<UserCustomExchangeRateUpdateResponse> {
    return request<UserCustomExchangeRateUpdateResponse>('post', 'v1/exchange_rates/user_custom/update.json', req);
}

export function deleteUserCustomExchangeRate(req: UserCustomExchangeRateDeleteRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/exchange_rates/user_custom/delete.json', req);
}
