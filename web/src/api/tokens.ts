import type { TokenInfoResponse, TokenRefreshResponse } from '@/models/token';
import { request } from './client';

export function listTokens(): Promise<TokenInfoResponse[]> {
    return request<TokenInfoResponse[]>('get', 'v1/tokens/list.json');
}

export function refreshToken(): Promise<TokenRefreshResponse> {
    return request<TokenRefreshResponse>('post', 'v1/tokens/refresh.json');
}

export function revokeToken(tokenId: string): Promise<boolean> {
    return request<boolean>('post', 'v1/tokens/revoke.json', { tokenId });
}

export function revokeAllTokens(): Promise<boolean> {
    return request<boolean>('post', 'v1/tokens/revoke_all.json');
}
