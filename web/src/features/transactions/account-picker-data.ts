import type { AccountInfoResponse } from '@/api/types';
import { ACCOUNT_CATEGORIES, categoryIdForBackendCategory } from '@/features/accounts/account-categories';

const MULTI_SUB_ACCOUNTS = 2;

export interface AccountPickerEntry {
    readonly account: AccountInfoResponse;
    readonly childAccounts: readonly AccountInfoResponse[];
    /** Parent/group rows only drill down; transactions must use a leaf account. */
    readonly selectable: boolean;
}

export interface AccountPickerGroup {
    readonly id: string;
    readonly name: string;
    readonly icon: string;
    readonly isLiability: boolean;
    readonly accounts: readonly AccountPickerEntry[];
}

export function isAccountGroup(account: AccountInfoResponse): boolean {
    return account.type === MULTI_SUB_ACCOUNTS || (account.subAccounts?.length ?? 0) > 0;
}

/** Finds a top-level account or one of its visible sub-accounts by id. */
export function findPickerAccount(accounts: readonly AccountInfoResponse[], id: string): AccountInfoResponse | undefined {
    if (!id) {
        return undefined;
    }

    for (const account of accounts) {
        if (account.id === id) {
            return account;
        }

        const child = account.subAccounts?.find((subAccount) => subAccount.id === id);
        if (child) {
            return child;
        }
    }

    return undefined;
}

/** Returns the top-level group id containing the given leaf or parent account. */
export function findPickerParentId(accounts: readonly AccountInfoResponse[], id: string): string {
    if (!id) {
        return '';
    }

    for (const account of accounts) {
        if (account.id === id) {
            return '';
        }
        if (account.subAccounts?.some((subAccount) => subAccount.id === id)) {
            return account.id;
        }
    }

    return '';
}

function matchesFilter(name: string, normalizedFilter: string): boolean {
    return !normalizedFilter || name.toLowerCase().includes(normalizedFilter);
}

export function buildAccountPickerGroups(
    accounts: readonly AccountInfoResponse[],
    normalizedFilter: string,
    excludeAccountId?: string,
): AccountPickerGroup[] {
    const groups = ACCOUNT_CATEGORIES.map((category) => ({
        id: category.id,
        name: category.name,
        icon: category.icon,
        isLiability: category.isLiability,
        accounts: [] as AccountPickerEntry[],
    }));
    const groupMap = new Map(groups.map((group) => [group.id, group]));

    for (const account of accounts) {
        if (account.hidden || account.id === excludeAccountId) {
            continue;
        }

        const groupId = categoryIdForBackendCategory(account.category);
        const group = groupMap.get(groupId) ?? groups[0];
        const children = (account.subAccounts ?? []).filter(
            (child) => !child.hidden && child.id !== excludeAccountId,
        );
        const categoryMatches = matchesFilter(group.name, normalizedFilter);
        const parentMatches = matchesFilter(account.name, normalizedFilter);
        const matchingChildren = children.filter((child) => parentMatches || categoryMatches || matchesFilter(child.name, normalizedFilter));
        const showAccount = categoryMatches || parentMatches || matchingChildren.length > 0;

        if (!showAccount) {
            continue;
        }

        group.accounts.push({
            account,
            childAccounts: parentMatches || categoryMatches ? children : matchingChildren,
            selectable: !isAccountGroup(account),
        });
    }

    return groups.filter((group) => group.accounts.length > 0);
}
