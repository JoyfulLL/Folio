import { describe, expect, it } from 'vitest';

import { CategoryType } from '@/core/category.ts';
import { TransactionRelatedAccountType } from '@/core/transaction.ts';
import { calculateCreditCardCycleUnsettledAmount } from '@/lib/credit_card_cycle.ts';
import type { TransactionStatisticResponseItem } from '@/models/transaction.ts';
import type { TransactionCategory } from '@/models/transaction_category.ts';

const categoriesMap: Record<string, TransactionCategory> = {
    '1': { id: '1', type: CategoryType.Expense } as TransactionCategory,
    '2': { id: '2', type: CategoryType.Income } as TransactionCategory
};

const CARD_ID = '10';

function item(categoryId: string, amount: string, accountId: string = CARD_ID, relatedAccountType?: TransactionRelatedAccountType): TransactionStatisticResponseItem {
    return {
        categoryId,
        accountId,
        amount,
        relatedAccountType
    } as TransactionStatisticResponseItem;
}

describe('credit card billing cycle unsettled amount', () => {
    it('adds expenses and subtracts refunds on the card', () => {
        const items = [item('1', '12000'), item('1', '500'), item('2', '2000')];

        expect(calculateCreditCardCycleUnsettledAmount(items, [CARD_ID], categoriesMap).toString()).toBe('10500');
    });

    it('subtracts repayments transferred into the card and adds transfers out of the card', () => {
        const items = [
            item('1', '10000'),
            item('0', '6000', CARD_ID, TransactionRelatedAccountType.TransferFrom),
            item('0', '300', CARD_ID, TransactionRelatedAccountType.TransferTo)
        ];

        expect(calculateCreditCardCycleUnsettledAmount(items, [CARD_ID], categoriesMap).toString()).toBe('4300');
    });

    it('ignores items on other accounts', () => {
        const items = [item('1', '12000'), item('1', '9999', '11')];

        expect(calculateCreditCardCycleUnsettledAmount(items, [CARD_ID], categoriesMap).toString()).toBe('12000');
    });

    it('supports aggregating multiple sub-accounts of a shared-limit pool', () => {
        const items = [item('1', '4000', '10'), item('1', '2500', '11')];

        expect(calculateCreditCardCycleUnsettledAmount(items, ['10', '11'], categoriesMap).toString()).toBe('6500');
    });

    it('returns zero when no statistics are returned', () => {
        expect(calculateCreditCardCycleUnsettledAmount([], [CARD_ID], categoriesMap).isZero()).toBe(true);
    });
});
