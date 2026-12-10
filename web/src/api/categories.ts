import { request } from './client';
import type { TransactionCategoryInfoResponse } from './types';

export interface CategoryCreateRequest {
    name: string;
    type: number;
    parentId: string;
    icon: string;
    iconType: number;
    color: string;
    comment: string;
    clientSessionId: string;
}

export interface CategoryModifyRequest extends CategoryCreateRequest {
    id: string;
    hidden: boolean;
}

export interface CategoryHideRequest {
    id: string;
    hidden: boolean;
}

export interface CategoryMoveItem {
    id: string;
    displayOrder: number;
}

export function listCategories(type?: number): Promise<Record<string, TransactionCategoryInfoResponse[]>> {
    return request<Record<string, TransactionCategoryInfoResponse[]>>(
        'get',
        'v1/transaction/categories/list.json',
        type === undefined ? {} : { type },
    );
}

export function addCategory(req: CategoryCreateRequest): Promise<TransactionCategoryInfoResponse> {
    return request<TransactionCategoryInfoResponse>('post', 'v1/transaction/categories/add.json', req);
}

export function modifyCategory(req: CategoryModifyRequest): Promise<TransactionCategoryInfoResponse> {
    return request<TransactionCategoryInfoResponse>('post', 'v1/transaction/categories/modify.json', req);
}

export function hideCategory(req: CategoryHideRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/transaction/categories/hide.json', req);
}

export function deleteCategory(id: string): Promise<boolean> {
    return request<boolean>('post', 'v1/transaction/categories/delete.json', { id });
}

export function moveCategories(newDisplayOrders: CategoryMoveItem[]): Promise<boolean> {
    return request<boolean>('post', 'v1/transaction/categories/move.json', { newDisplayOrders });
}
