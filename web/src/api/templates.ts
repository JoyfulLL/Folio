import { request } from './client';
import type { TransactionTemplateInfoResponse } from './types';

export const TEMPLATE_TYPE_NORMAL = 1;
export const TEMPLATE_TYPE_SCHEDULE = 2;

export const SCHEDULE_FREQUENCY_DISABLED = 0;
export const SCHEDULE_FREQUENCY_WEEKLY = 1;
export const SCHEDULE_FREQUENCY_MONTHLY = 2;
export const SCHEDULE_FREQUENCY_DAILY = 3;
export const SCHEDULE_FREQUENCY_YEARLY = 4;
export const SCHEDULE_FREQUENCY_EVERY_N_DAYS = 5;

export interface TemplateCreateRequest {
    templateType: number;
    name: string;
    type: number;
    categoryId: string;
    sourceAccountId: string;
    destinationAccountId: string;
    sourceAmount: number;
    destinationAmount: number;
    hideAmount: boolean;
    tagIds: string[];
    comment: string;
    scheduledFrequencyType?: number;
    scheduledFrequency?: string;
    scheduledStartDate?: string;
    scheduledEndDate?: string;
    timeZone?: string;
    utcOffset?: number;
    clientSessionId: string;
}

export interface TemplateModifyRequest {
    id: string;
    templateType: number;
    name: string;
    type: number;
    categoryId: string;
    sourceAccountId: string;
    destinationAccountId: string;
    sourceAmount: number;
    destinationAmount: number;
    hideAmount: boolean;
    tagIds: string[];
    comment: string;
    scheduledFrequencyType?: number;
    scheduledFrequency?: string;
    scheduledStartDate?: string;
    scheduledEndDate?: string;
    timeZone?: string;
    utcOffset?: number;
}

export interface TemplateHideRequest {
    id: string;
    hidden: boolean;
}

export interface TemplateMoveItem {
    id: string;
    displayOrder: number;
}

export function listTemplates(templateType: number): Promise<TransactionTemplateInfoResponse[]> {
    return request<TransactionTemplateInfoResponse[]>('get', 'v1/transaction/templates/list.json', { templateType });
}

export function getTemplate(id: string): Promise<TransactionTemplateInfoResponse> {
    return request<TransactionTemplateInfoResponse>('get', 'v1/transaction/templates/get.json', { id });
}

export function addTemplate(req: TemplateCreateRequest): Promise<TransactionTemplateInfoResponse> {
    return request<TransactionTemplateInfoResponse>('post', 'v1/transaction/templates/add.json', req);
}

export function modifyTemplate(req: TemplateModifyRequest): Promise<TransactionTemplateInfoResponse> {
    return request<TransactionTemplateInfoResponse>('post', 'v1/transaction/templates/modify.json', req);
}

export function hideTemplate(req: TemplateHideRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/transaction/templates/hide.json', req);
}

export function deleteTemplate(id: string): Promise<boolean> {
    return request<boolean>('post', 'v1/transaction/templates/delete.json', { id });
}

export function moveTemplates(newDisplayOrders: TemplateMoveItem[]): Promise<boolean> {
    return request<boolean>('post', 'v1/transaction/templates/move.json', { newDisplayOrders });
}
