import { describe, expect, it } from 'vitest';

import type { AccountInfoResponse } from '@/api/types';
import { buildExchangeRateMap } from '../account-balance-summary';
import { getAccountDisplayBalance, sumAccountDisplayBalances } from '../account-display-balance';

const rateMap = buildExchangeRateMap([
    { currency: 'CNY', rate: '0.14' },
    { currency: 'JPY', rate: '0.0067' },
]);

function account(id: string, balance: string, currency: string, extra: Partial<AccountInfoResponse> = {}): AccountInfoResponse {
    return {
        id,
        name: id,
        parentId: '0',
        category: 1,
        type: 1,
        icon: '1',
        iconType: 0,
        color: '000000',
        currency,
        balance,
        comment: '',
        displayOrder: 1,
        hidden: false,
        isAsset: true,
        isLiability: false,
        ...extra,
    };
}

describe('getAccountDisplayBalance', () => {
    it('sums visible sub-accounts instead of showing the zero parent balance', () => {
        const group = account('group', '0', '---', {
            type: 2,
            subAccounts: [
                account('sub-a', '500000', 'JPY'),
                account('sub-b', '500000', 'JPY'),
            ],
        });

        expect(getAccountDisplayBalance(group, rateMap, 'CNY')).toEqual({
            amountCents: 1000000,
            currency: 'JPY',
            isIncomplete: false,
        });
    });

    it('shows only the selected sub-account', () => {
        const group = account('group', '0', '---', {
            type: 2,
            subAccounts: [
                account('sub-a', '500000', 'JPY'),
                account('sub-b', '700000', 'JPY'),
            ],
        });

        expect(getAccountDisplayBalance(group, rateMap, 'CNY', { selectedSubAccountId: 'sub-b' })?.amountCents).toBe(700000);
    });

    it('excludes hidden sub-accounts unless requested', () => {
        const group = account('group', '0', '---', {
            type: 2,
            subAccounts: [
                account('visible', '500000', 'JPY'),
                account('hidden', '700000', 'JPY', { hidden: true }),
            ],
        });

        expect(getAccountDisplayBalance(group, rateMap, 'CNY')?.amountCents).toBe(500000);
        expect(getAccountDisplayBalance(group, rateMap, 'CNY', { showHiddenSubAccounts: true })?.amountCents).toBe(1200000);
    });

    it('converts mixed-currency groups to the default currency', () => {
        const group = account('investment', '0', '---', {
            category: 5,
            type: 2,
            subAccounts: [
                account('cny', '100000', 'CNY'),
                account('jpy', '100000', 'JPY'),
            ],
        });

        expect(getAccountDisplayBalance(group, rateMap, 'CNY')).toEqual({
            amountCents: 2189552,
            currency: 'CNY',
            isIncomplete: false,
        });
    });

    it('uses bank-stated limits to value a shared-limit credit card pool', () => {
        const pool = account('pool', '0', 'CNY', {
            category: 3,
            type: 2,
            creditCardLimit: '3000000',
            subAccounts: [
                account('cny-card', '-200000', 'CNY', { isAsset: false, isLiability: true }),
                account('usd-card', '-100000', 'USD', {
                    isAsset: false,
                    isLiability: true,
                    creditCardCurrencyLimit: '461500',
                }),
            ],
        });
        const ratesWithUsd = buildExchangeRateMap([
            { currency: 'CNY', rate: '0.14' },
            { currency: 'USD', rate: '1' },
        ]);
        const result = getAccountDisplayBalance(pool, ratesWithUsd, 'CNY');

        expect(result?.currency).toBe('CNY');
        expect(result?.amountCents).toBeCloseTo(850054, 0); // 200000 + 100000 * 3000000 / 461500
        expect(result?.isIncomplete).toBe(false);
    });

    it('counts hidden cards in a shared-limit credit card pool', () => {
        const pool = account('pool', '0', 'CNY', {
            category: 3,
            type: 2,
            creditCardLimit: '3000000',
            subAccounts: [
                account('visible', '-200000', 'CNY', { isAsset: false, isLiability: true }),
                account('hidden', '-100000', 'CNY', { isAsset: false, isLiability: true, hidden: true }),
            ],
        });

        expect(getAccountDisplayBalance(pool, rateMap, 'CNY')?.amountCents).toBe(300000);
    });

    it('normalizes liability debt to a positive displayed amount', () => {
        const liability = account('debt', '-12345', 'CNY', { isAsset: false, isLiability: true, category: 5 });

        expect(getAccountDisplayBalance(liability, rateMap, 'CNY')?.amountCents).toBe(12345);
    });

    it('marks the result incomplete when a sub-account cannot be converted', () => {
        const group = account('group', '0', '---', {
            type: 2,
            subAccounts: [
                account('cny', '100000', 'CNY'),
                account('eur', '100000', 'EUR'),
            ],
        });

        expect(getAccountDisplayBalance(group, rateMap, 'CNY')).toEqual({
            amountCents: 100000,
            currency: 'CNY',
            isIncomplete: true,
        });
    });
});

describe('sumAccountDisplayBalances', () => {
    it('sums expanded groups in the default currency', () => {
        const accounts = [
            account('savings', '0', '---', {
                type: 2,
                subAccounts: [
                    account('sub-a', '500000', 'JPY'),
                    account('sub-b', '500000', 'JPY'),
                ],
            }),
            account('cash', '100000', 'CNY'),
        ];

        expect(sumAccountDisplayBalances(accounts, rateMap, 'CNY')).toEqual({
            amountCents: 20995522, // 100000 + trunc(1000000 * 0.14 / 0.0067)
            currency: 'CNY',
            isIncomplete: false,
        });
    });
});
