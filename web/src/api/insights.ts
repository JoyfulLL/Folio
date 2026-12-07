import { request } from './client';

// Types ported from src/models/explorer.ts (original Vue app) and
// pkg/models/explorer.go (Go backend).

export type InsightsExplorerConditionValue = string | string[] | number[];

export interface InsightsExplorerCondition {
    readonly field: string;
    readonly operator: string;
    readonly value: InsightsExplorerConditionValue;
}

export type InsightsExplorerConditionRelation = 'first' | 'and' | 'or' | 'and(' | 'or(' | ')';

export interface InsightsExplorerConditionWithRelation {
    readonly condition?: InsightsExplorerCondition; // omitted when relation is ')'
    readonly relation: InsightsExplorerConditionRelation;
}

export interface InsightsExplorerQuery {
    readonly id: string;
    readonly name: string;
    readonly conditions: InsightsExplorerConditionWithRelation[];
}

export interface InsightsExplorerFilterData {
    readonly queries: InsightsExplorerQuery[];
    readonly timezoneUsedForDateRange: number;
    readonly datatableQuerySource: string;
    readonly countPerPage: number;
    readonly chartType: string;
    readonly categoryDimension: string;
    readonly seriesDimension: string;
    readonly amountRangeCount: number;
    readonly valueMetric: string;
    readonly chartSortingType: number;
    readonly customChartDisplayLayout: number;
    readonly customChartScript: string;
}

export interface InsightsExplorerInfoResponse {
    readonly id: string;
    readonly name: string;
    readonly displayOrder: number;
    readonly hidden: boolean;
    readonly data?: InsightsExplorerFilterData;
}

export interface InsightsExplorerCreateRequest {
    readonly name: string;
    readonly data: InsightsExplorerFilterData;
    readonly clientSessionId?: string;
}

export interface InsightsExplorerModifyRequest {
    readonly id: string;
    readonly name: string;
    readonly data: InsightsExplorerFilterData;
    readonly hidden: boolean;
    readonly clientSessionId?: string;
}

export interface InsightsExplorerHideRequest {
    readonly id: string;
    readonly hidden: boolean;
}

export interface InsightsExplorerNewDisplayOrderRequest {
    readonly id: string;
    readonly displayOrder: number;
}

export interface InsightsExplorerMoveRequest {
    readonly newDisplayOrders: InsightsExplorerNewDisplayOrderRequest[];
}

export interface InsightsExplorerDeleteRequest {
    readonly id: string;
}

export function listExplorers(): Promise<InsightsExplorerInfoResponse[]> {
    return request<InsightsExplorerInfoResponse[]>('get', 'v1/insights/explorers/list.json');
}

export function getExplorer(id: string): Promise<InsightsExplorerInfoResponse> {
    return request<InsightsExplorerInfoResponse>('get', `v1/insights/explorers/get.json?id=${encodeURIComponent(id)}`);
}

export function addExplorer(req: InsightsExplorerCreateRequest): Promise<InsightsExplorerInfoResponse> {
    return request<InsightsExplorerInfoResponse>('post', 'v1/insights/explorers/add.json', req);
}

export function modifyExplorer(req: InsightsExplorerModifyRequest): Promise<InsightsExplorerInfoResponse> {
    return request<InsightsExplorerInfoResponse>('post', 'v1/insights/explorers/modify.json', req);
}

export function hideExplorer(req: InsightsExplorerHideRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/insights/explorers/hide.json', req);
}

export function moveExplorer(req: InsightsExplorerMoveRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/insights/explorers/move.json', req);
}

export function deleteExplorer(req: InsightsExplorerDeleteRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/insights/explorers/delete.json', req);
}
