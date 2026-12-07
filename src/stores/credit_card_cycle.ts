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
import { calculateCreditCardCycleUnsettledAmount } from '@/lib/credit_card_cycle.ts';
import services from '@/lib/services.ts';
import logger from '@/lib/logger.ts';

interface CreditCardCycleSubject {
    accountId: string;
    statementDate: number;
    includeStatementDate: boolean;
}

interface CreditCardCycleRequestGroup {
    range: TimeRangeAndDateType;
    subjects: CreditCardCycleSubject[];
}

// Loads the unsettled amount of the previous and current billing cycle for every credit card
// that has a statement date configured. The date ranges come from the same helper used by the
// transaction list's "Current Billing Cycle" / "Previous Billing Cycle" filter options.
export const useCreditCardCycleStore = defineStore('creditCardCycle', () => {
    const accountsStore = useAccountsStore();
    const categoriesStore = useTransactionCategoriesStore();
    const userStore = useUserStore();

    const previousCycleAmounts = ref<Record<string, BigDecimal>>({});
    const currentCycleAmounts = ref<Record<string, BigDecimal>>({});
    const loading = ref<boolean>(false);
    const loaded = ref<boolean>(false);

    function getCycleRange(dateType: number, subject: CreditCardCycleSubject): TimeRangeAndDateType | null {
        return getDateRangeByBillingCycleDateType(
            dateType,
            userStore.currentUserFirstDayOfWeek,
            userStore.currentUserFiscalYearStart,
            subject.statementDate,
            subject.includeStatementDate
        );
    }

    // Shared-limit pool cards keep their own statement date, so compute each sub-account
    // separately. A single-account card is its own subject.
    function getSubjects(card: Account): CreditCardCycleSubject[] {
        const candidates: Account[] = card.subAccounts && card.subAccounts.length ? card.subAccounts : [card];
        const subjects: CreditCardCycleSubject[] = [];

        for (const candidate of candidates) {
            if (candidate.category !== AccountCategory.CreditCard.type) {
                continue;
            }

            const statementDate = accountsStore.getAccountStatementDate(candidate.id);

            if (!statementDate) {
                continue;
            }

            subjects.push({
                accountId: candidate.id,
                statementDate,
                includeStatementDate: accountsStore.getAccountStatementDateIncludeTransaction(candidate.id)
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

            const previousGroups: Record<string, CreditCardCycleRequestGroup> = {};
            const currentGroups: Record<string, CreditCardCycleRequestGroup> = {};

            for (const card of accountsStore.allAccounts) {
                if (card.category !== AccountCategory.CreditCard.type) {
                    continue;
                }

                for (const subject of getSubjects(card)) {
                    const previousRange = getCycleRange(DateRange.PreviousBillingCycle.type, subject);
                    const currentRange = getCycleRange(DateRange.CurrentBillingCycle.type, subject);

                    if (previousRange) {
                        const key = `${previousRange.minTime}_${previousRange.maxTime}`;

                        if (!previousGroups[key]) {
                            previousGroups[key] = { range: previousRange, subjects: [] };
                        }

                        previousGroups[key].subjects.push(subject);
                    }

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
            const previousResults: Record<string, BigDecimal> = {};
            const currentResults: Record<string, BigDecimal> = {};

            const loadGroup = (groups: Record<string, CreditCardCycleRequestGroup>, results: Record<string, BigDecimal>, intervalName: string): void => {
                for (const group of Object.values(groups)) {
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
                            results[subject.accountId] = calculateCreditCardCycleUnsettledAmount(
                                items,
                                [subject.accountId],
                                categoriesStore.allTransactionCategoriesMap
                            );
                        }
                    }).catch(error => {
                        logger.error(`failed to load credit card ${intervalName} billing cycle unsettled amount`, error);
                    }));
                }
            };

            loadGroup(previousGroups, previousResults, 'previous');
            loadGroup(currentGroups, currentResults, 'current');

            await Promise.all(tasks);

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
