import { request } from './client';
import type { TransactionTagInfoResponse } from './types';

export interface TagGroupInfoResponse {
    readonly id: string;
    readonly name: string;
    readonly displayOrder: number;
}

export interface TagCreateRequest {
    groupId: string;
    name: string;
}

export interface TagModifyRequest extends TagCreateRequest {
    id: string;
}

export interface TagHideRequest {
    id: string;
    hidden: boolean;
}

export interface TagMoveItem {
    id: string;
    displayOrder: number;
}

export function listTagGroups(): Promise<TagGroupInfoResponse[]> {
    return request<TagGroupInfoResponse[]>('get', 'v1/transaction/tags/groups/list.json');
}

export function listTags(groupId?: string): Promise<TransactionTagInfoResponse[]> {
    return request<TransactionTagInfoResponse[]>(
        'get',
        'v1/transaction/tags/list.json',
        groupId === undefined ? {} : { group_id: groupId },
    );
}

export function addTag(req: TagCreateRequest): Promise<TransactionTagInfoResponse> {
    return request<TransactionTagInfoResponse>('post', 'v1/transaction/tags/add.json', req);
}

export function modifyTag(req: TagModifyRequest): Promise<TransactionTagInfoResponse> {
    return request<TransactionTagInfoResponse>('post', 'v1/transaction/tags/modify.json', req);
}

export function hideTag(req: TagHideRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/transaction/tags/hide.json', req);
}

export function deleteTag(id: string): Promise<boolean> {
    return request<boolean>('post', 'v1/transaction/tags/delete.json', { id });
}

export function moveTags(newDisplayOrders: TagMoveItem[]): Promise<boolean> {
    return request<boolean>('post', 'v1/transaction/tags/move.json', { newDisplayOrders });
}
