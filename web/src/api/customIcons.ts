import { request, uploadRequest } from './client';

// Types ported from src/models/user_custom_icon.ts (original Vue app).

export interface UserCustomIconInfoResponse {
    readonly id: string;
    readonly displayOrder: number;
    readonly originalUrl: string;
}

export interface UserCustomIconListResponse {
    readonly items: UserCustomIconInfoResponse[];
    readonly expiresAt: number;
}

export interface UserCustomIconNewDisplayOrderRequest {
    readonly id: string;
    readonly displayOrder: number;
}

export interface UserCustomIconMoveRequest {
    readonly newDisplayOrders: UserCustomIconNewDisplayOrderRequest[];
}

export interface UserCustomIconDeleteRequest {
    readonly id: string;
}

// Icon image URLs are never built here. GET /icons/:file requires a derived
// scoped token that only the server generates, so the frontend always uses the
// `originalUrl` values returned by v1/custom_icons/list.json (kept in the
// customIcons store), exactly like the original Vue app.

export function listCustomIcons(): Promise<UserCustomIconListResponse> {
    return request<UserCustomIconListResponse>('get', 'v1/custom_icons/list.json');
}

export function uploadCustomIcon(iconFile: File, clientSessionId?: string): Promise<UserCustomIconInfoResponse> {
    const formData = new FormData();
    formData.append('icon', iconFile);

    if (clientSessionId) {
        formData.append('clientSessionId', clientSessionId);
    }

    return uploadRequest<UserCustomIconInfoResponse>('v1/custom_icons/upload.json', formData);
}

export function moveCustomIcons(req: UserCustomIconMoveRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/custom_icons/move.json', req);
}

export function deleteCustomIcon(req: UserCustomIconDeleteRequest): Promise<boolean> {
    return request<boolean>('post', 'v1/custom_icons/delete.json', req);
}
