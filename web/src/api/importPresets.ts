import { request } from './client';

// Types ported from src/models/import_preset.ts (original Vue app).

export interface ImportPresetAdditionalOptions {
    readonly payeeAsTag?: boolean;
    readonly payeeAsDescription?: boolean;
    readonly memberAsTag?: boolean;
    readonly projectAsTag?: boolean;
    readonly merchantAsTag?: boolean;
}

export interface ImportPresetInfoResponse {
    readonly id: string;
    readonly name: string;
    readonly displayOrder: number;
    readonly fileType: string;
    readonly fileSubType: string;
    readonly fileEncoding: string;
    readonly handlingMethod: number;
    readonly additionalOptions: ImportPresetAdditionalOptions;
    readonly additionalPrompt: string;
    readonly dataMapping: string;
    readonly customScript: string;
    readonly autoExecuteScript: boolean;
    readonly replaceRules: string;
}

export interface ImportPresetCreateRequest {
    readonly name: string;
    readonly fileType: string;
    readonly fileSubType: string;
    readonly fileEncoding: string;
    readonly handlingMethod: number;
    readonly additionalOptions: ImportPresetAdditionalOptions;
    readonly additionalPrompt: string;
    readonly dataMapping: string;
    readonly customScript: string;
    readonly autoExecuteScript: boolean;
    readonly replaceRules: string;
    readonly clientSessionId: string;
}

export interface ImportPresetModifyRequest {
    readonly id: string;
    readonly name: string;
    readonly fileType: string;
    readonly fileSubType: string;
    readonly fileEncoding: string;
    readonly handlingMethod: number;
    readonly additionalOptions: ImportPresetAdditionalOptions;
    readonly additionalPrompt: string;
    readonly dataMapping: string;
    readonly customScript: string;
    readonly autoExecuteScript: boolean;
    readonly replaceRules: string;
}

export interface ImportPresetNewDisplayOrderRequest {
    readonly id: string;
    readonly displayOrder: number;
}

export interface ImportPresetMoveRequest {
    readonly newDisplayOrders: ImportPresetNewDisplayOrderRequest[];
}

export interface ImportPresetDeleteRequest {
    readonly id: string;
}

export function listImportPresets(): Promise<ImportPresetInfoResponse[]> {
    return request<ImportPresetInfoResponse[]>('get', 'v1/import_presets/list.json');
}

export function getImportPreset(id: string): Promise<ImportPresetInfoResponse> {
    return request<ImportPresetInfoResponse>('get', `v1/import_presets/get.json?id=${encodeURIComponent(id)}`);
}

export function addImportPreset(req: ImportPresetCreateRequest): Promise<ImportPresetInfoResponse> {
    return request<ImportPresetInfoResponse>('post', 'v1/import_presets/add.json', req);
}

export function modifyImportPreset(req: ImportPresetModifyRequest): Promise<ImportPresetInfoResponse> {
    return request<ImportPresetInfoResponse>('post', 'v1/import_presets/modify.json', req);
}

export function moveImportPreset(req: ImportPresetMoveRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/import_presets/move.json', req);
}

export function deleteImportPreset(req: ImportPresetDeleteRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/import_presets/delete.json', req);
}
