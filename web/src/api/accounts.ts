import { request } from './client';
import type { AccountInfoResponse } from './types';

export function listAccounts({ visibleOnly }: { visibleOnly: boolean }): Promise<AccountInfoResponse[]> {
    return request<AccountInfoResponse[]>('get', `v1/accounts/list.json?visible_only=${visibleOnly}`);
}
