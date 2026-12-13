import { useCallback, useEffect, useState } from 'react';

import type { AccountInfoResponse } from '@/api/types';
import type { TransactionStatisticResponseItem } from '@/models/transaction.ts';
import type { BigDecimal } from '@/core/numeral.ts';
import type { TimeRangeAndDateType, WeekDayValue } from '@/core/datetime.ts';
import { DateRange } from '@/core/datetime.ts';

import { listCategories } from '@/api/categories';
import { getTransactionStatistics } from '@/api/transactions';
import { getDateRangeByBillingCycleDateType } from '@/lib/datetime.ts';
import { calculateCreditCardCycleNewSpending } from '@/lib/credit_card_cycle.ts';
import { BIG_DECIMAL_ZERO, parseBigDecimal } from '@/lib/numeral.ts';
import { useAuthStore } from '@/stores/auth';
import logger from '@/lib/logger.ts';

const CREDIT_CARD_CATEGORY = 3;

interface CreditCardCycleSubject {
    accountId: string;
    statementDate: number;
    includeStatementDate: boolean;
    // The card's outstanding debt as a positive amount. The stored liability balance is
    // negative when money is owed, so it is negated here.
    balance: BigDecimal;
}

interface CreditCardCycleRequestGroup {
    range: TimeRangeAndDateType;
    subjects: CreditCardCycleSubject[];
}

export interface CreditCardCycleAmounts {
    previousCycleAmounts: Record<string, BigDecimal>;
    currentCycleAmounts: Record<string, BigDecimal>;
    loading: boolean;
    reload: () => void;
}

// Mirrors the Vue app's credit card cycle store. Each card's balance is split into the two
// amounts shown on the liabilities page so that they always add back up to the balance:
//   - currentCycleAmounts  (本期未结清): new spending in the current billing cycle.
//   - previousCycleAmounts (上期未结清): balance - currentCycleAmounts (repayments reduce it).
export function useCreditCardCycleAmounts(accounts: AccountInfoResponse[]): CreditCardCycleAmounts {
    const user = useAuthStore((state) => state.user);
    const firstDayOfWeek = (user?.firstDayOfWeek ?? 1) as WeekDayValue;
    const fiscalYearStart = user?.fiscalYearStart ?? 0;

    const [amounts, setAmounts] = useState<{ previous: Record<string, BigDecimal>; current: Record<string, BigDecimal> }>({
        previous: {},
        current: {},
    });
    const [loading, setLoading] = useState<boolean>(true);
    const [reloadCount, setReloadCount] = useState(0);

    const reload = useCallback(() => setReloadCount((count) => count + 1), []);

    useEffect(() => {
        let cancelled = false;

        setLoading(true);

        async function load(): Promise<void> {
            try {
                // The statistics response only carries category ids. Without the category list
                // every item would be skipped and the card would wrongly show 0.
                const categoryGroups = await listCategories();
                const categoriesMap: Record<string, { readonly type: number }> = {};

                for (const categoryList of Object.values(categoryGroups)) {
                    for (const category of categoryList) {
                        categoriesMap[category.id] = { type: category.type };
                    }
                }

                if (cancelled) {
                    return;
                }

                const subjects: CreditCardCycleSubject[] = [];
                const currentGroups: Record<string, CreditCardCycleRequestGroup> = {};

                for (const card of accounts) {
                    if (card.category !== CREDIT_CARD_CATEGORY) {
                        continue;
                    }

                    const candidates: AccountInfoResponse[] = card.subAccounts?.length ? card.subAccounts : [card];

                    for (const candidate of candidates) {
                        const statementDate = candidate.creditCardStatementDate ?? 0;
                        const subject: CreditCardCycleSubject = {
                            accountId: candidate.id,
                            statementDate,
                            includeStatementDate: !!candidate.creditCardStatementDateIncludeTransaction,
                            balance: parseBigDecimal(candidate.balance).negate(),
                        };

                        subjects.push(subject);

                        if (!statementDate) {
                            continue;
                        }

                        const range = getDateRangeByBillingCycleDateType(
                            DateRange.CurrentBillingCycle.type,
                            firstDayOfWeek,
                            fiscalYearStart,
                            statementDate,
                            subject.includeStatementDate
                        );

                        if (!range) {
                            continue;
                        }

                        const key = `${range.minTime}_${range.maxTime}`;

                        if (!currentGroups[key]) {
                            currentGroups[key] = { range, subjects: [] };
                        }

                        currentGroups[key].subjects.push(subject);
                    }
                }

                const tasks: Promise<void>[] = [];
                const currentResults: Record<string, BigDecimal> = {};

                for (const group of Object.values(currentGroups)) {
                    tasks.push(getTransactionStatistics({
                        startTime: group.range.minTime,
                        endTime: group.range.maxTime,
                        useTransactionTimezone: false,
                        tagFilter: '',
                        keyword: '',
                        matchMode: 0,
                    }).then(response => {
                        const items: TransactionStatisticResponseItem[] = response.items ?? [];

                        for (const subject of group.subjects) {
                            currentResults[subject.accountId] = calculateCreditCardCycleNewSpending(
                                items,
                                [subject.accountId],
                                categoriesMap
                            );
                        }
                    }).catch(error => {
                        logger.error('failed to load credit card billing cycle new spending', error);
                    }));
                }

                await Promise.all(tasks);

                if (cancelled) {
                    return;
                }

                const previousResults: Record<string, BigDecimal> = {};

                for (const subject of subjects) {
                    const currentAmount = currentResults[subject.accountId] ?? BIG_DECIMAL_ZERO;
                    currentResults[subject.accountId] = currentAmount;
                    previousResults[subject.accountId] = subject.balance.subtract(currentAmount);
                }

                setAmounts({ previous: previousResults, current: currentResults });
            } catch (error) {
                logger.error('failed to initialize credit card billing cycle amounts', error);
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        void load();

        return () => {
            cancelled = true;
        };
    }, [accounts, firstDayOfWeek, fiscalYearStart, reloadCount]);

    return {
        previousCycleAmounts: amounts.previous,
        currentCycleAmounts: amounts.current,
        loading,
        reload,
    };
}
