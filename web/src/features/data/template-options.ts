import { listAccounts } from '@/api/accounts';
import { listCategories } from '@/api/categories';

export interface CategoryOption {
    id: string;
    name: string;
    type: number;
}

export interface AccountOption {
    id: string;
    name: string;
    subAccounts?: AccountOption[];
}

/** Structural subset shared by AccountOption and AccountInfoResponse. */
export interface AccountTreeNode {
    readonly id: string;
    readonly name: string;
    readonly subAccounts?: readonly AccountTreeNode[];
}

export interface TemplateOptions {
    categories: CategoryOption[];
    accounts: AccountOption[];
}

export interface AccountSelectOption {
    id: string;
    label: string;
}

function toAccountOption(account: AccountTreeNode): AccountOption {
    return {
        id: account.id,
        name: account.name,
        subAccounts: (account.subAccounts ?? []).map(toAccountOption),
    };
}

/** Parent accounts are group headers only; child accounts are the selectable leaves. */
export function flattenAccountOptions(accounts: readonly AccountTreeNode[]): AccountSelectOption[] {
    const result: AccountSelectOption[] = [];
    const walk = (items: readonly AccountTreeNode[], ancestors: string[]): void => {
        for (const account of items) {
            const children = account.subAccounts ?? [];
            const path = [...ancestors, account.name];
            if (children.length > 0) {
                walk(children, path);
            } else {
                result.push({ id: account.id, label: path.join(' › ') });
            }
        }
    };
    walk(accounts, []);
    return result;
}

export function findAccountPath(accounts: readonly AccountTreeNode[], id: string): string {
    for (const account of accounts) {
        if (account.id === id) {
            return account.name;
        }
        const childPath = findAccountPath(account.subAccounts ?? [], id);
        if (childPath) {
            return `${account.name} › ${childPath}`;
        }
    }
    return '';
}

export async function loadTemplateOptions(): Promise<TemplateOptions> {
    const [groupedCategories, accounts] = await Promise.all([listCategories(), listAccounts({ visibleOnly: true })]);
    const categories: CategoryOption[] = [];

    for (const group of Object.values(groupedCategories)) {
        for (const category of group ?? []) {
            const subCategories = category.subCategories ?? [];
            if (subCategories.length > 0) {
                for (const subCategory of subCategories) {
                    categories.push({ id: subCategory.id, name: subCategory.name, type: subCategory.type });
                }
            } else {
                categories.push({ id: category.id, name: category.name, type: category.type });
            }
        }
    }

    return {
        categories,
        accounts: accounts.map(toAccountOption),
    };
}
