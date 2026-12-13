import { ref } from 'vue';
import { defineStore } from 'pinia';

import { DateRange } from '@/core/datetime.ts';
import type { BigDecimal } from '@/core/numeral.ts';
import { AccountCategory } from '@/core/account.ts';

import { useAccountsStore } from '@/stores/account.ts';
import { useTransactionCategoriesStore } from '@/stores/transactionCategory.ts';
import { useUserStore } from '@/stores/user.ts';

import type { Account } from '@/models/account.ts';
import type { TimeRangeAndDateType } from '@/core/datetime.ts';
import type { TransactionStatisticResponseItem } from '@/models/transaction.ts';

import { getDateRangeByBillingCycleDateType } from '@/lib/datetime.ts';
import { calculateCreditCardCycleNewSpending } from '@/lib/credit_card_cycle.ts';
import { BIG_DECIMAL_ZERO, parseBigDecimal } from '@/lib/numeral.ts';
import services from '@/lib/services.ts';
import logger from '@/lib/logger.ts';

interface CreditCardCycleSubject {
    accountId: string;
    statementDate: number;
    includeStatementDate: boolean;
    // The card's outstanding debt, expressed as a positive amount (the stored liability balance
    // is negative when money is owed, so it is negated here).
    balance: BigDecimal;
}

interface CreditCardCycleRequestGroup {
    range: TimeRangeAndDateType;
    subjects: CreditCardCycleSubject[];
}

// Loads the unsettled amount of the previous and current billing cycle for every credit card.
//
// The credit card account list shows the card's outstanding balance (余额). This store splits that
// balance into the two amounts the liabilities page shows, so that they always add back up to the
// balance:
//   - currentCycleAmounts  (本期未结清): the card's new spending in the current billing cycle.
//   - previousCycleAmounts (上期未结清): the balance carried over from before this cycle,
//     i.e. balance - currentCycleAmounts (repayments this cycle reduce it).
export const useCreditCardCycleStore = defineStore('creditCardCycle', () => {
    const accountsStore = useAccountsStore();
    const categoriesStore = useTransactionCategoriesStore();
    const userStore = useUserStore();

    const previousCycleAmounts = ref<Record<string, BigDecimal>>({});
    const currentCycleAmounts = ref<Record<string, BigDecimal>>({});
    const loading = ref<boolean>(false);
    const loaded = ref<boolean>(false);

    function getCycleRange(dateType: number, subject: CreditCardCycleSubject): TimeRangeAndDateType | null {
        if (!subject.statementDate) {
            return null;
        }

        return getDateRangeByBillingCycleDateType(
            dateType,
            userStore.currentUserFirstDayOfWeek,
            userStore.currentUserFiscalYearStart,
            subject.statementDate,
            subject.includeStatementDate
        );
    }

    // Shared-limit pool cards keep their own statement date and balance, so each sub-account is
    // treated as its own subject. A single-account card is its own subject.
    function getSubjects(card: Account): CreditCardCycleSubject[] {
        const candidates: Account[] = card.subAccounts && card.subAccounts.length ? card.subAccounts : [card];
        const subjects: CreditCardCycleSubject[] = [];

        for (const candidate of candidates) {
            if (candidate.category !== AccountCategory.CreditCard.type) {
                continue;
            }

            const statementDate = accountsStore.getAccountStatementDate(candidate.id);

            subjects.push({
                accountId: candidate.id,
                statementDate: statementDate ?? 0,
                includeStatementDate: accountsStore.getAccountStatementDateIncludeTransaction(candidate.id),
                balance: parseBigDecimal(candidate.balance).negate()
            });
        }

        return subjects;
    }

    async function loadCreditCardCycleAmounts(force: boolean): Promise<void> {
        if (loading.value || (loaded.value && !force)) {
            return;
        }

        loading.value = true;

        try {
            // The statistics response only carries category ids. Without the category list the
            // amounts cannot be classified as income/expense, so every item would be skipped and
            // the card would wrongly show 0.
            await categoriesStore.loadAllCategories({ force: force });

            const currentGroups: Record<string, CreditCardCycleRequestGroup> = {};
            const subjects: CreditCardCycleSubject[] = [];

            for (const card of accountsStore.allAccounts) {
                if (card.category !== AccountCategory.CreditCard.type) {
                    continue;
                }

                for (const subject of getSubjects(card)) {
                    subjects.push(subject);

                    const currentRange = getCycleRange(DateRange.CurrentBillingCycle.type, subject);

                    if (currentRange) {
                        const key = `${currentRange.minTime}_${currentRange.maxTime}`;

                        if (!currentGroups[key]) {
                            currentGroups[key] = { range: currentRange, subjects: [] };
                        }

                        currentGroups[key].subjects.push(subject);
                    }
                }
            }

            const tasks: Promise<void>[] = [];
            const currentResults: Record<string, BigDecimal> = {};

            for (const group of Object.values(currentGroups)) {
                tasks.push(services.getTransactionStatistics({
                    startTime: group.range.minTime,
                    endTime: group.range.maxTime,
                    tagFilter: '',
                    keyword: '',
                    matchMode: 0,
                    useTransactionTimezone: false
                }).then(response => {
                    const data = response.data;

                    if (!data || !data.success || !data.result) {
                        return;
                    }

                    const items: TransactionStatisticResponseItem[] = data.result.items;

                    for (const subject of group.subjects) {
                        currentResults[subject.accountId] = calculateCreditCardCycleNewSpending(
                            items,
                            [subject.accountId],
                            categoriesStore.allTransactionCategoriesMap
                        );
                    }
                }).catch(error => {
                    logger.error('failed to load credit card billing cycle new spending', error);
                }));
            }

            await Promise.all(tasks);

            const previousResults: Record<string, BigDecimal> = {};

            for (const subject of subjects) {
                const currentAmount = currentResults[subject.accountId] ?? BIG_DECIMAL_ZERO;
                currentResults[subject.accountId] = currentAmount;
                previousResults[subject.accountId] = subject.balance.subtract(currentAmount);
            }

            previousCycleAmounts.value = previousResults;
            currentCycleAmounts.value = currentResults;
            loaded.value = true;
        } finally {
            loading.value = false;
        }
    }

    return {
        previousCycleAmounts,
        currentCycleAmounts,
        loading,
        loaded,
        loadCreditCardCycleAmounts
    };
});
