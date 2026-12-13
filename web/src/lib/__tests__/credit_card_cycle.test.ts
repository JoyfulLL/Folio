import { describe, expect, it } from 'vitest';

import { CategoryType } from '@/core/category.ts';
import { TransactionRelatedAccountType } from '@/core/transaction.ts';
import { calculateCreditCardCycleNewSpending } from '../credit_card_cycle';

const categories = {
    '10': { type: CategoryType.Expense },
    '20': { type: CategoryType.Income },
    '30': { type: CategoryType.Transfer },
};

describe('calculateCreditCardCycleNewSpending', () => {
    it('adds expenses and cash advances, subtracts refunds', () => {
        const items = [
            { categoryId: '10', accountId: '100', amount: '1200' },
            { categoryId: '20', accountId: '100', amount: '200' },
            { categoryId: '10', accountId: '100', relatedAccountType: TransactionRelatedAccountType.TransferTo, amount: '300' },
        ];

        expect(calculateCreditCardCycleNewSpending(items, ['100'], categories).toString()).toBe('1300');
    });

    it('skips repayments transferred into the card', () => {
        const items = [
            { categoryId: '10', accountId: '100', amount: '1200' },
            { categoryId: '30', accountId: '100', relatedAccountType: TransactionRelatedAccountType.TransferFrom, amount: '500' },
        ];

        expect(calculateCreditCardCycleNewSpending(items, ['100'], categories).toString()).toBe('1200');
    });

    it('ignores other accounts and unknown categories', () => {
        const items = [
            { categoryId: '10', accountId: '999', amount: '900' },
            { categoryId: 'missing', accountId: '100', amount: '400' },
        ];

        expect(calculateCreditCardCycleNewSpending(items, ['100'], categories).isZero()).toBe(true);
    });
});
