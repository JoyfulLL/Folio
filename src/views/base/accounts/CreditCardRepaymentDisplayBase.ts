import { useI18n } from '@/locales/helpers.ts';

import { useAccountsStore } from '@/stores/account.ts';
import { useCreditCardCycleStore } from '@/stores/credit_card_cycle.ts';

import { AccountCategory, AccountType } from '@/core/account.ts';
import type { Account } from '@/models/account.ts';
import type { BigDecimal } from '@/core/numeral.ts';

import { getYearMonthDayDateTime } from '@/lib/datetime.ts';
import {
    aggregateCreditCardRepaymentStates,
    buildCreditCardRepaymentUiState,
    CreditCardRepaymentUiLevel,
    CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY,
    isCreditCardRepaymentPending,
    isCreditCardRepaymentVisible,
    numericDateToDay,
    type CreditCardRepaymentRules,
    type CreditCardRepaymentStateEntry,
    type CreditCardRepaymentStateSummary,
    type CreditCardRepaymentUiState
} from '@/lib/credit_card_repayment_display.ts';

// The visual tone of a repayment badge. Not every level deserves one: a card with nothing to say
// renders no badge at all.
const REPAYMENT_TONES: Record<CreditCardRepaymentUiLevel, string> = {
    [CreditCardRepaymentUiLevel.NotConfigured]: '',
    [CreditCardRepaymentUiLevel.NoBill]: '',
    [CreditCardRepaymentUiLevel.Paid]: 'success',
    [CreditCardRepaymentUiLevel.Upcoming]: 'muted',
    [CreditCardRepaymentUiLevel.Soon]: 'warning',
    [CreditCardRepaymentUiLevel.Urgent]: 'warning',
    [CreditCardRepaymentUiLevel.DueToday]: 'error',
    [CreditCardRepaymentUiLevel.Overdue]: 'error'
};

const REPAYMENT_ICONS: Record<CreditCardRepaymentUiLevel, string> = {
    [CreditCardRepaymentUiLevel.NotConfigured]: '',
    [CreditCardRepaymentUiLevel.NoBill]: '',
    [CreditCardRepaymentUiLevel.Paid]: 'check',
    [CreditCardRepaymentUiLevel.Upcoming]: 'clock',
    [CreditCardRepaymentUiLevel.Soon]: 'clockFast',
    [CreditCardRepaymentUiLevel.Urgent]: 'clockFast',
    [CreditCardRepaymentUiLevel.DueToday]: 'alert',
    [CreditCardRepaymentUiLevel.Overdue]: 'error'
};

export function useCreditCardRepaymentDisplayBase() {
    const { tt, formatDateTimeToShortMonthDay, formatDateTimeToShortDate } = useI18n();

    const accountsStore = useAccountsStore();
    const creditCardCycleStore = useCreditCardCycleStore();

    // Sub-accounts of a shared limit pool may not repeat the card's own rules, so they inherit
    // them from the main account, the same way the statement date does.
    function getRepaymentRules(account: Account): CreditCardRepaymentRules {
        const mainAccount = account.parentId && account.parentId !== '0'
            ? accountsStore.allAccountsMap[account.parentId]
            : null;

        return {
            statementDate: accountsStore.getAccountStatementDate(account.id) ?? account.creditCardStatementDate ?? mainAccount?.creditCardStatementDate,
            repaymentDateType: account.creditCardRepaymentDateType ?? mainAccount?.creditCardRepaymentDateType,
            repaymentDaysAfterStatement: account.creditCardRepaymentDaysAfterStatement ?? mainAccount?.creditCardRepaymentDaysAfterStatement,
            repaymentDayOfMonth: account.creditCardRepaymentDayOfMonth ?? mainAccount?.creditCardRepaymentDayOfMonth
        };
    }

    function getAmountOwed(account: Account): BigDecimal | undefined {
        return creditCardCycleStore.previousCycleAmounts[account.id];
    }

    function getRepaymentState(account: Account): CreditCardRepaymentUiState | null {
        if (account.category !== AccountCategory.CreditCard.type) {
            return null;
        }

        return buildCreditCardRepaymentUiState(getRepaymentRules(account), accountsStore.creditCardRepaymentStatusMap[account.id], {
            amountOwed: getAmountOwed(account)
        });
    }

    // Whether one physical card has a bill that needs attention right now. Used to mark the
    // sub-account tab of a card that is urgent even while another tab is selected, so that the
    // position of the account card can stay independent of the selected tab.
    function needsRepaymentAttention(account: Account): boolean {
        const state = getRepaymentState(account);

        return !!state && (state.level === CreditCardRepaymentUiLevel.Overdue || state.level === CreditCardRepaymentUiLevel.DueToday);
    }

    function isCreditCardSubAccount(subAccount: Account): boolean {
        return subAccount.category === AccountCategory.CreditCard.type;
    }

    // Resolve the badge for one card of the account list, honouring the sub-account tab the user
    // has selected. With "All" selected the most urgent physical card wins, because a reminder
    // for one card must not be hidden behind a calm sibling.
    function getRepaymentSummary(account: Account, subAccountId?: string): CreditCardRepaymentStateSummary | null {
        if (account.category !== AccountCategory.CreditCard.type) {
            return null;
        }

        if (subAccountId && account.subAccounts) {
            const subAccount = account.subAccounts.find(candidate => candidate.id === subAccountId);

            if (subAccount) {
                const state = getRepaymentState(subAccount);

                return state ? { state, accountName: subAccount.name, pendingCount: isCreditCardRepaymentPending(state) ? 1 : 0 } : null;
            }
        }

        if (account.type === AccountType.MultiSubAccounts.type && account.subAccounts?.length) {
            const entries: CreditCardRepaymentStateEntry[] = [];

            for (const subAccount of account.subAccounts) {
                if (!isCreditCardSubAccount(subAccount) || subAccount.hidden) {
                    continue;
                }

                const state = getRepaymentState(subAccount);

                if (state) {
                    entries.push({ accountName: subAccount.name, state });
                }
            }

            if (entries.length) {
                return aggregateCreditCardRepaymentStates(entries);
            }
        }

        const state = getRepaymentState(account);

        return state ? { state, accountName: account.name, pendingCount: isCreditCardRepaymentPending(state) ? 1 : 0 } : null;
    }

    function formatRepaymentDate(scheduledDate: number): string {
        const day = numericDateToDay(scheduledDate);

        if (!day) {
            return '';
        }

        const dateTime = getYearMonthDayDateTime(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate());

        // A repayment date of the current year needs no year, and the badge has little room for it
        return day.getUTCFullYear() === new Date().getFullYear()
            ? formatDateTimeToShortMonthDay(dateTime)
            : formatDateTimeToShortDate(dateTime);
    }

    function getRepaymentLabel(summary: CreditCardRepaymentStateSummary | null | undefined): string {
        const state = summary?.state;

        if (!state) {
            return '';
        }

        if (state.level === CreditCardRepaymentUiLevel.Paid) {
            return tt('pageSpecific.accountListPage.repaid');
        } else if (state.level === CreditCardRepaymentUiLevel.Overdue) {
            return tt('pageSpecific.creditCardRepayment.overdue', { days: Math.abs(state.daysLeft) });
        } else if (state.level === CreditCardRepaymentUiLevel.DueToday) {
            return tt('pageSpecific.creditCardRepayment.dueToday');
        } else if (state.level === CreditCardRepaymentUiLevel.Soon || state.level === CreditCardRepaymentUiLevel.Urgent) {
            return tt('pageSpecific.creditCardRepayment.daysLeft', { days: state.daysLeft });
        }

        return tt('pageSpecific.creditCardRepayment.repaymentDate', { date: formatRepaymentDate(state.scheduledDate) });
    }

    // Name of the physical card the badge refers to. It is only worth showing when a card groups
    // several of them, otherwise it just repeats the card's own name.
    function getRepaymentSourceName(summary: CreditCardRepaymentStateSummary | null | undefined, account: Account): string {
        return summary && account.type === AccountType.MultiSubAccounts.type ? summary.accountName : '';
    }

    function getRepaymentTone(level: CreditCardRepaymentUiLevel | null | undefined): string {
        return level ? (REPAYMENT_TONES[level] || '') : '';
    }

    function getRepaymentIcon(level: CreditCardRepaymentUiLevel | null | undefined): string {
        return level ? (REPAYMENT_ICONS[level] || '') : '';
    }

    function shouldShowRepaymentBadge(summary: CreditCardRepaymentStateSummary | null | undefined): boolean {
        return !!summary && isCreditCardRepaymentVisible(summary.state);
    }

    // The most urgent state among a set of cards, used by the section summary of the liabilities
    // page. Cards without anything to report are left out.
    function getPendingSummary(accounts: Account[]): { pendingCount: number; nearest: CreditCardRepaymentStateSummary | null } {
        let pendingCount = 0;
        let nearest: CreditCardRepaymentStateSummary | null = null;

        for (const account of accounts) {
            const summary = getRepaymentSummary(account);

            if (!summary || !isCreditCardRepaymentPending(summary.state)) {
                continue;
            }

            pendingCount += summary.pendingCount;

            if (!nearest
                || CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY[summary.state.level] > CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY[nearest.state.level]
                || (CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY[summary.state.level] === CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY[nearest.state.level]
                    && summary.state.daysLeft < nearest.state.daysLeft)) {
                nearest = summary;
            }
        }

        return { pendingCount, nearest };
    }

    return {
        getRepaymentRules,
        getRepaymentState,
        getRepaymentSummary,
        getRepaymentLabel,
        getRepaymentSourceName,
        getRepaymentTone,
        getRepaymentIcon,
        shouldShowRepaymentBadge,
        needsRepaymentAttention,
        formatRepaymentDate,
        getPendingSummary
    };
}
