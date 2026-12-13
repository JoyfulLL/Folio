import { describe, expect, it } from 'vitest';

import type { AccountInfoResponse } from '@/api/types';
import {
    buildAccountPickerGroups,
    findPickerAccount,
    findPickerParentId,
    isAccountGroup,
} from './account-picker-data';

function account(id: string, name: string, category: number, extra: Partial<AccountInfoResponse> = {}): AccountInfoResponse {
    return {
        id,
        name,
        parentId: '0',
        category,
        type: 1,
        icon: '1',
        iconType: 0,
        color: '000000',
        currency: 'CNY',
        balance: '1000',
        comment: '',
        displayOrder: 1,
        hidden: false,
        isAsset: true,
        isLiability: false,
        ...extra,
    };
}

describe('account picker data', () => {
    const savingsGroup = account('group-savings', 'ABC Bank', 8, {
        type: 2,
        balance: '0',
        subAccounts: [
            account('savings-a', 'Savings A', 8, { parentId: 'group-savings' }),
            account('savings-b', 'Savings B', 8, { parentId: 'group-savings' }),
        ],
    });
    const creditCardGroup = account('group-card', 'Card Bank', 3, {
        type: 2,
        balance: '0',
        subAccounts: [
            account('card-a', 'Card A', 3, { parentId: 'group-card', isAsset: false, isLiability: true }),
        ],
    });
    const investmentGroup = account('group-investment', 'Broker', 7, {
        type: 2,
        balance: '0',
        subAccounts: [
            account('investment-a', 'Fund A', 7, { parentId: 'group-investment' }),
        ],
    });
    const allAccounts = [savingsGroup, creditCardGroup, investmentGroup];

    it('marks every multi-sub-account parent as non-selectable across categories', () => {
        expect(isAccountGroup(savingsGroup)).toBe(true);
        expect(isAccountGroup(creditCardGroup)).toBe(true);
        expect(isAccountGroup(investmentGroup)).toBe(true);

        const groups = buildAccountPickerGroups(allAccounts, '');
        const savings = groups.find((group) => group.id === 'savings');
        const creditCard = groups.find((group) => group.id === 'credit-card');
        const investment = groups.find((group) => group.id === 'investment');

        expect(savings?.accounts[0]?.selectable).toBe(false);
        expect(creditCard?.accounts[0]?.selectable).toBe(false);
        expect(investment?.accounts[0]?.selectable).toBe(false);
    });

    it('keeps sub-accounts available for selection under their parent', () => {
        const groups = buildAccountPickerGroups(allAccounts, '');
        const savings = groups.find((group) => group.id === 'savings');

        expect(savings?.accounts[0]?.childAccounts.map((child) => child.id)).toEqual(['savings-a', 'savings-b']);
        expect(findPickerAccount(allAccounts, 'savings-b')?.name).toBe('Savings B');
        expect(findPickerParentId(allAccounts, 'savings-b')).toBe('group-savings');
    });

    it('matches sub-account names without exposing unrelated accounts', () => {
        const groups = buildAccountPickerGroups(allAccounts, 'card a');
        const creditCard = groups.find((group) => group.id === 'credit-card');

        expect(creditCard?.accounts).toHaveLength(1);
        expect(creditCard?.accounts[0]?.childAccounts.map((child) => child.id)).toEqual(['card-a']);
        expect(groups.find((group) => group.id === 'savings')).toBeUndefined();
        expect(groups.find((group) => group.id === 'investment')).toBeUndefined();
    });

    it('excludes a selected account from either the parent or child list', () => {
        const groups = buildAccountPickerGroups(allAccounts, '', 'savings-b');
        const savings = groups.find((group) => group.id === 'savings');

        expect(savings?.accounts[0]?.childAccounts.map((child) => child.id)).toEqual(['savings-a']);

        const withoutParent = buildAccountPickerGroups(allAccounts, '', 'group-savings');
        expect(withoutParent.find((group) => group.id === 'savings')).toBeUndefined();
    });
});
