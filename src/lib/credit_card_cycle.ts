import { CategoryType } from '@/core/category.ts';
import type { BigDecimal } from '@/core/numeral.ts';
import { TransactionRelatedAccountType } from '@/core/transaction.ts';
import { BIG_DECIMAL_ZERO, parseBigDecimal } from '@/lib/numeral.ts';
import type { TransactionCategory } from '@/models/transaction_category.ts';
import type { TransactionStatisticResponseItem } from '@/models/transaction.ts';

// The "本期未结清" (current cycle unsettled amount) of a credit card is the money that newly
// left the card in the current billing cycle: purchases and cash advances minus refunds and
// income. A repayment transferred into the card pays down the amount carried over from the
// previous statement, so it is deliberately NOT subtracted here; it reduces the previous
// unsettled amount instead (see useCreditCardCycleStore).
export function calculateCreditCardCycleNewSpending(
    items: TransactionStatisticResponseItem[],
    accountIds: string[],
    categoriesMap: Record<string, TransactionCategory>
): BigDecimal {
    const wantedAccountIds = new Set<string>(accountIds);
    let total: BigDecimal = BIG_DECIMAL_ZERO;

    for (const item of items) {
        if (!item.accountId || !wantedAccountIds.has(item.accountId)) {
            continue;
        }

        const amount = parseBigDecimal(item.amount);

        if (item.relatedAccountType) {
            // TransferFrom means money came into the card (a repayment). It reduces the previous
            // balance, not the current cycle's new spending, so it is skipped. TransferTo means
            // money left the card (a cash advance), which adds to the current cycle's debt.
            if (item.relatedAccountType === TransactionRelatedAccountType.TransferFrom) {
                continue;
            }

            total = total.add(amount);
        } else {
            const categoryType = categoriesMap[item.categoryId]?.type;

            if (categoryType === CategoryType.Expense) {
                total = total.add(amount);
            } else if (categoryType === CategoryType.Income) {
                total = total.subtract(amount);
            }
        }
    }

    return total;
}
