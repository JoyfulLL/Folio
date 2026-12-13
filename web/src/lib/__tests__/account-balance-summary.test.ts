import { describe, expect, it } from 'vitest';

import type { AccountInfoResponse } from '@/api/types';
import { buildExchangeRateMap, calculateAccountSummaryTotals, convertCentsToCurrency } from '../account-balance-summary';

const rateMap = buildExchangeRateMap([
    { currency: 'CNY', rate: '0.14' },
    { currency: 'JPY', rate: '0.0067' },
]);

function account(id: string, balance: string, currency: string, isAsset: boolean, isLiability: boolean, extra: Partial<AccountInfoResponse> = {}): AccountInfoResponse {
    return {
        id,
        name: id,
        parentId: '0',
        category: isAsset ? 1 : 5,
        type: 1,
        icon: '1',
        iconType: 0,
        color: '000000',
        currency,
        balance,
        comment: '',
        displayOrder: 1,
        hidden: false,
        isAsset,
        isLiability,
        ...extra,
    };
}

describe('calculateAccountSummaryTotals', () => {
    it('matches the Vue formulas: net = all balances, liabilities negated', () => {
        const accounts = [
            account('1', '100000', 'CNY', true, false),
            account('2', '-20000', 'CNY', false, true),
        ];

        const result = calculateAccountSummaryTotals(accounts, rateMap, 'CNY', new Set());

        expect(result.totalAssets).toBe(100000);
        expect(result.totalLiabilities).toBe(20000);
        expect(result.netAssets).toBe(80000);
        expect(result.accountCount).toBe(2);
    });

    it('converts every balance to the default currency before summing', () => {
        const accounts = [
            account('1', '100000', 'CNY', true, false),
            account('2', '100000', 'JPY', true, false),
        ];

        const result = calculateAccountSummaryTotals(accounts, rateMap, 'CNY', new Set());

        expect(result.totalAssets).toBe(2189552); // 100000 + trunc(100000 * 0.14 / 0.0067)
        expect(result.netAssets).toBe(result.totalAssets);
    });

    it('expands multi sub-accounts and skips hidden and excluded accounts', () => {
        const accounts = [
            account('group', '0', 'CNY', false, false, {
                type: 2,
                subAccounts: [
                    account('sub1', '30000', 'CNY', true, false),
                    account('sub2', '10000', 'CNY', true, false, { hidden: true }),
                    account('sub3', '5000', 'CNY', true, false),
                ],
            }),
            account('excluded', '70000', 'CNY', true, false),
        ];

        const result = calculateAccountSummaryTotals(accounts, rateMap, 'CNY', new Set(['excluded']));

        expect(result.totalAssets).toBe(35000);
        expect(result.netAssets).toBe(35000);
    });
});

describe('convertCentsToCurrency', () => {
    it('returns zero and same-currency amounts without rates', () => {
        expect(convertCentsToCurrency(0, 'JPY', 'CNY', new Map())).toBe(0);
        expect(convertCentsToCurrency(123, 'CNY', 'CNY', new Map())).toBe(123);
    });

    it('returns null when a rate is unavailable', () => {
        expect(convertCentsToCurrency(123, 'EUR', 'CNY', rateMap)).toBeNull();
    });
});
