import { request } from './client';
import type { AccountInfoResponse } from './types';

export interface AccountCreateRequest {
    name: string;
    category: number;
    type: number;
    icon: string;
    iconType: number;
    color: string;
    currency: string;
    balance: string;
    balanceTime: number;
    comment: string;
    creditCardStatementDate?: number;
    creditCardLimit?: string;
    creditCardBankName?: string;
    creditCardCardName?: string;
    creditCardLastFourDigits?: string;
    creditCardExpireMonth?: number;
    creditCardExpireYear?: number;
    creditCardCardholderName?: string;
    creditCardStatementDateIncludeTransaction?: boolean;
    creditCardRepaymentDateType?: number;
    creditCardRepaymentDaysAfterStatement?: number;
    creditCardRepaymentDayOfMonth?: number;
    creditCardStatementReminderEnabled?: boolean;
    creditCardStatementEmailEnabled?: boolean;
    creditCardRepaymentReminderEnabled?: boolean;
    creditCardRepaymentReminderDaysBefore?: number;
    creditCardNotificationMinutesOfDay?: number;
    creditCardNotificationTimezoneName?: string;
    creditCardNotificationTimezoneUtcOffset?: number;
    creditCardIsEntityCard?: boolean;
    creditCardCurrencyLimit?: string;
    clientSessionId?: string;
    subAccounts?: AccountCreateRequest[];
}

export interface AccountModifyRequest {
    id: string;
    name: string;
    category: number;
    icon: string;
    iconType: number;
    color: string;
    currency?: string;
    balance?: string;
    balanceTime?: number;
    lastReconciledTime?: number;
    comment: string;
    hidden: boolean;
    creditCardStatementDate?: number;
    creditCardLimit?: string;
    creditCardBankName?: string;
    creditCardCardName?: string;
    creditCardLastFourDigits?: string;
    creditCardExpireMonth?: number;
    creditCardExpireYear?: number;
    creditCardCardholderName?: string;
    creditCardStatementDateIncludeTransaction?: boolean;
    creditCardRepaymentDateType?: number;
    creditCardRepaymentDaysAfterStatement?: number;
    creditCardRepaymentDayOfMonth?: number;
    creditCardStatementReminderEnabled?: boolean;
    creditCardStatementEmailEnabled?: boolean;
    creditCardRepaymentReminderEnabled?: boolean;
    creditCardRepaymentReminderDaysBefore?: number;
    creditCardNotificationMinutesOfDay?: number;
    creditCardNotificationTimezoneName?: string;
    creditCardNotificationTimezoneUtcOffset?: number;
    creditCardIsEntityCard?: boolean;
    creditCardCurrencyLimit?: string;
    clientSessionId?: string;
    subAccounts?: AccountModifyRequest[];
}

export interface AccountHideRequest {
    id: string;
    hidden: boolean;
}

export interface AccountMoveItem {
    id: string;
    displayOrder: number;
}

export interface AccountReshapeRequest {
    operation: number;
    accountIds?: string[];
    parentAccountId?: string;
    subAccountIds?: string[];
    name?: string;
}

export interface CreditCardRepaymentStatusRequest {
    id: string;
    scheduledDate?: number;
}

export interface CreditCardRepaymentStatusResponse {
    scheduledDate: number;
    statementDate: number;
    paid: boolean;
    source: number;
}

export interface AccountLastReconciledTimeRequest {
    id: string;
    lastReconciledTime: number;
}

export function listAccounts({ visibleOnly }: { visibleOnly: boolean }): Promise<AccountInfoResponse[]> {
    return request<AccountInfoResponse[]>('get', 'v1/accounts/list.json?visible_only=' + visibleOnly);
}

export function getAccount(id: string): Promise<AccountInfoResponse> {
    return request<AccountInfoResponse>('get', `v1/accounts/get.json?id=${encodeURIComponent(id)}`);
}

export function addAccount(req: AccountCreateRequest): Promise<AccountInfoResponse> {
    return request<AccountInfoResponse>('post', 'v1/accounts/add.json', req);
}

export function modifyAccount(req: AccountModifyRequest): Promise<AccountInfoResponse> {
    return request<AccountInfoResponse>('post', 'v1/accounts/modify.json', req);
}

export function hideAccount(req: AccountHideRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/accounts/hide.json', req);
}

export function deleteAccount(id: string): Promise<boolean> {
    return request<boolean>('post', 'v1/accounts/delete.json', { id });
}

export function deleteSubAccount(id: string): Promise<boolean> {
    return request<boolean>('post', 'v1/accounts/sub_account/delete.json', { id });
}

export function moveAccounts(newDisplayOrders: AccountMoveItem[]): Promise<boolean> {
    return request<boolean>('post', 'v1/accounts/move.json', { newDisplayOrders });
}

export function reshapeAccounts(req: AccountReshapeRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/accounts/reshape.json', req);
}

export function updateAccountLastReconciledTime(req: AccountLastReconciledTimeRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/accounts/update/last_reconciled_time.json', req);
}

export function getCreditCardRepaymentStatus(
    req: CreditCardRepaymentStatusRequest,
): Promise<CreditCardRepaymentStatusResponse> {
    const params: Record<string, string | number> = { id: req.id };

    if (req.scheduledDate !== undefined) {
        params.scheduledDate = req.scheduledDate;
    }

    return request<CreditCardRepaymentStatusResponse>('get', 'v1/accounts/credit_card_repayment_status.json', params);
}

export function markCreditCardRepaymentPaid(
    req: CreditCardRepaymentStatusRequest,
): Promise<CreditCardRepaymentStatusResponse> {
    return request<CreditCardRepaymentStatusResponse>('post', 'v1/accounts/credit_card_repayment/paid.json', req);
}

export function unmarkCreditCardRepaymentPaid(
    req: CreditCardRepaymentStatusRequest,
): Promise<CreditCardRepaymentStatusResponse> {
    return request<CreditCardRepaymentStatusResponse>('post', 'v1/accounts/credit_card_repayment/unpaid.json', req);
}
