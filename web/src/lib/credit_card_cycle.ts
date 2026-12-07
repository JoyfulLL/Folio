import { CategoryType } from '@/core/category.ts';
import type { BigDecimal } from '@/core/numeral.ts';
import { TransactionRelatedAccountType } from '@/core/transaction.ts';
import { BIG_DECIMAL_ZERO, parseBigDecimal } from '@/lib/numeral.ts';
import type { TransactionCategory } from '@/models/transaction_category.ts';
import type { TransactionStatisticResponseItem } from '@/models/transaction.ts';

// The unsettled amount of a credit card in one billing cycle is the money that left the card
// (expenses and transfers out) minus the money that came back to it (refunds and repayments).
// This mirrors the statistics page's own income/expense classification instead of inventing a
// separate set of rules.
export function calculateCreditCardCycleUnsettledAmount(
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
            // Statistics group both sides of a transfer. An item on the card with
            // TransferFrom means money came into the card (a repayment), which reduces
            // what is unsettled. TransferTo means money left the card, which increases it.
            if (item.relatedAccountType === TransactionRelatedAccountType.TransferFrom) {
                total = total.subtract(amount);
            } else {
                total = total.add(amount);
            }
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
