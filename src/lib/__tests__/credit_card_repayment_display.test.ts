import { describe, expect, it } from 'vitest';

import { CreditCardRepaymentStatusSource, type CreditCardRepaymentStatusResponse } from '@/models/credit_card_repayment_status.ts';
import {
    aggregateCreditCardRepaymentStates,
    buildCreditCardRepaymentUiState,
    CreditCardRepaymentUiLevel,
    dayToNumericDate,
    getBillRepaymentDay,
    getNextRepaymentDay,
    getRepaymentDayFromStatement,
    hasCreditCardRepaymentRules,
    numericDateToDay
} from '@/lib/credit_card_repayment_display.ts';
import { parseBigDecimal } from '@/lib/numeral.ts';

function localDay(year: number, month: number, day: number): Date {
    return new Date(year, month - 1, day);
}

function utcDay(year: number, month: number, day: number): Date {
    return new Date(Date.UTC(year, month - 1, day));
}

// Statement date on the 5th, repayment 20 days after it: the December bill is due on the 25th.
const DAYS_AFTER_STATEMENT = {
    statementDate: 5,
    repaymentDateType: 1,
    repaymentDaysAfterStatement: 20
};

// Statement date on the 5th, repayment always on the 25th of the same month.
const FIXED_DAY_AFTER = {
    statementDate: 5,
    repaymentDateType: 2,
    repaymentDayOfMonth: 25
};

// Statement date on the 20th, repayment always on the 15th, which can only be the next month.
const FIXED_DAY_BEFORE = {
    statementDate: 20,
    repaymentDateType: 2,
    repaymentDayOfMonth: 15
};

const OWED = parseBigDecimal('123400');
const NOTHING_OWED = parseBigDecimal('0');

function status(paid: boolean, scheduledDate: number, source = CreditCardRepaymentStatusSource.Auto): CreditCardRepaymentStatusResponse {
    return {
        paid,
        scheduledDate,
        statementDate: 20261205,
        source
    };
}

describe('credit card repayment rules', () => {
    it('rejects cards without a usable rule', () => {
        expect(hasCreditCardRepaymentRules(null)).toBe(false);
        expect(hasCreditCardRepaymentRules({ statementDate: 5 })).toBe(false);
        expect(hasCreditCardRepaymentRules({ statementDate: 5, repaymentDateType: 1, repaymentDaysAfterStatement: 0 })).toBe(false);
        expect(hasCreditCardRepaymentRules(DAYS_AFTER_STATEMENT)).toBe(true);
    });

    it('places a fixed repayment day in the month after the statement date when it falls before it', () => {
        expect(dayToNumericDate(getRepaymentDayFromStatement(utcDay(2026, 12, 5), FIXED_DAY_AFTER))).toBe(20261225);
        expect(dayToNumericDate(getRepaymentDayFromStatement(utcDay(2026, 12, 20), FIXED_DAY_BEFORE))).toBe(20270115);
    });

    it('normalizes a statement day that the month does not have', () => {
        // A statement on the 31st of a month that only has 30 days rolls into the next month
        const statementDay = utcDay(2026, 1, 31);

        expect(dayToNumericDate(getRepaymentDayFromStatement(statementDay, {
            statementDate: 31,
            repaymentDateType: 2,
            repaymentDayOfMonth: 31
        }))).toBe(20260303);
    });
});

describe('credit card repayment date resolution', () => {
    it('uses the most recently issued bill as the date the user has to pay', () => {
        expect(dayToNumericDate(getBillRepaymentDay(DAYS_AFTER_STATEMENT, localDay(2026, 12, 17)))).toBe(20261225);
        // After the 25th the December bill is still the most recent one, so its date repeats
        expect(dayToNumericDate(getBillRepaymentDay(DAYS_AFTER_STATEMENT, localDay(2026, 12, 28)))).toBe(20261225);
        // Once the January statement is out, the bill to pay becomes the January one
        expect(dayToNumericDate(getBillRepaymentDay(DAYS_AFTER_STATEMENT, localDay(2027, 1, 8)))).toBe(20270125);
    });

    it('falls back to the previous statement when this month has not issued one yet', () => {
        expect(dayToNumericDate(getBillRepaymentDay(FIXED_DAY_BEFORE, localDay(2026, 12, 17)))).toBe(20261215);
    });

    it('always reports an upcoming date, matching the cycle the backend calls current', () => {
        expect(dayToNumericDate(getNextRepaymentDay(DAYS_AFTER_STATEMENT, localDay(2026, 12, 17)))).toBe(20261225);
        // The backend skips a repayment date that has passed, so it can never report an overdue
        // cycle. That is why the overdue state needs the bill date plus the owed amount.
        expect(dayToNumericDate(getNextRepaymentDay(DAYS_AFTER_STATEMENT, localDay(2026, 12, 28)))).toBe(20270125);
    });

    it('converts numeric dates back and forth', () => {
        expect(dayToNumericDate(numericDateToDay(20261225))).toBe(20261225);
        expect(numericDateToDay(0)).toBeNull();
        expect(numericDateToDay(20261340)).toBeNull();
        expect(dayToNumericDate(null)).toBe(0);
    });
});

describe('credit card repayment ui state', () => {
    it('says nothing for a card without repayment rules', () => {
        const state = buildCreditCardRepaymentUiState({ statementDate: 5 }, status(false, 20261225), {
            amountOwed: OWED,
            now: localDay(2026, 12, 17)
        });

        expect(state.level).toBe(CreditCardRepaymentUiLevel.NotConfigured);
    });

    it('counts down the days of a bill that is due soon', () => {
        const state = buildCreditCardRepaymentUiState(DAYS_AFTER_STATEMENT, status(false, 20261225), {
            amountOwed: OWED,
            now: localDay(2026, 12, 17)
        });

        expect(state.level).toBe(CreditCardRepaymentUiLevel.Upcoming);
        expect(state.daysLeft).toBe(8);
        expect(state.scheduledDate).toBe(20261225);

        const soon = buildCreditCardRepaymentUiState(DAYS_AFTER_STATEMENT, status(false, 20261225), {
            amountOwed: OWED,
            now: localDay(2026, 12, 20)
        });

        expect(soon.level).toBe(CreditCardRepaymentUiLevel.Soon);
        expect(soon.daysLeft).toBe(5);
    });

    it('escalates as the repayment date approaches', () => {
        const at = (day: number) => buildCreditCardRepaymentUiState(DAYS_AFTER_STATEMENT, status(false, 20261225), {
            amountOwed: OWED,
            now: localDay(2026, 12, day)
        });

        expect(at(24).level).toBe(CreditCardRepaymentUiLevel.Urgent);
        expect(at(24).daysLeft).toBe(1);
        expect(at(25).level).toBe(CreditCardRepaymentUiLevel.DueToday);
        expect(at(25).daysLeft).toBe(0);
    });

    it('reports an overdue bill once its repayment date has passed', () => {
        const state = buildCreditCardRepaymentUiState(DAYS_AFTER_STATEMENT, status(false, 20270125), {
            amountOwed: OWED,
            now: localDay(2026, 12, 28)
        });

        expect(state.level).toBe(CreditCardRepaymentUiLevel.Overdue);
        expect(state.daysLeft).toBe(-3);
        expect(state.scheduledDate).toBe(20261225);
    });

    it('keeps an overdue bill overdue after the next statement has been issued', () => {
        const state = buildCreditCardRepaymentUiState(DAYS_AFTER_STATEMENT, status(false, 20270125), {
            amountOwed: OWED,
            now: localDay(2026, 12, 31)
        });

        expect(state.level).toBe(CreditCardRepaymentUiLevel.Overdue);
        expect(state.daysLeft).toBe(-6);
    });

    it('reports overdue even before the current month statement is out', () => {
        const state = buildCreditCardRepaymentUiState(FIXED_DAY_BEFORE, status(false, 20270115), {
            amountOwed: OWED,
            now: localDay(2026, 12, 17)
        });

        expect(state.level).toBe(CreditCardRepaymentUiLevel.Overdue);
        expect(state.daysLeft).toBe(-2);
        expect(state.scheduledDate).toBe(20261215);
    });

    it('shows a settled card as repaid instead of pending', () => {
        const state = buildCreditCardRepaymentUiState(DAYS_AFTER_STATEMENT, status(true, 20261225, CreditCardRepaymentStatusSource.Manual), {
            amountOwed: NOTHING_OWED,
            now: localDay(2026, 12, 28)
        });

        expect(state.level).toBe(CreditCardRepaymentUiLevel.Paid);
        expect(state.manual).toBe(true);
    });

    it('says nothing is owed when the closed cycles are settled', () => {
        const state = buildCreditCardRepaymentUiState(DAYS_AFTER_STATEMENT, status(false, 20261225), {
            amountOwed: parseBigDecimal('-100'),
            now: localDay(2026, 12, 17)
        });

        expect(state.level).toBe(CreditCardRepaymentUiLevel.NoBill);
    });

    it('never claims an overdue bill without billing cycle amounts', () => {
        // The account list page has no billing cycle amounts, and a repaid card looks exactly
        // like an overdue one there, so only the next upcoming date may be shown.
        const state = buildCreditCardRepaymentUiState(DAYS_AFTER_STATEMENT, status(false, 20270125), {
            now: localDay(2026, 12, 28)
        });

        expect(state.level).toBe(CreditCardRepaymentUiLevel.Upcoming);
        expect(state.daysLeft).toBe(28);
        expect(state.scheduledDate).toBe(20270125);
    });
});

describe('credit card repayment state aggregation', () => {
    const state = (level: CreditCardRepaymentUiLevel, daysLeft: number) => ({
        level,
        scheduledDate: 20261225,
        daysLeft,
        manual: false
    });

    it('returns null without any card', () => {
        expect(aggregateCreditCardRepaymentStates([])).toBeNull();
    });

    it('lets the most urgent card win and counts the pending ones', () => {
        const summary = aggregateCreditCardRepaymentStates([
            { accountName: 'UnionPay', state: state(CreditCardRepaymentUiLevel.Soon, 8) },
            { accountName: 'VISA', state: state(CreditCardRepaymentUiLevel.Overdue, -2) },
            { accountName: 'JCB', state: state(CreditCardRepaymentUiLevel.Paid, 20) }
        ]);

        expect(summary?.state.level).toBe(CreditCardRepaymentUiLevel.Overdue);
        expect(summary?.accountName).toBe('VISA');
        expect(summary?.pendingCount).toBe(2);
    });

    it('breaks ties by the closest repayment date', () => {
        const summary = aggregateCreditCardRepaymentStates([
            { accountName: 'UnionPay', state: state(CreditCardRepaymentUiLevel.Soon, 8) },
            { accountName: 'VISA', state: state(CreditCardRepaymentUiLevel.Soon, 3) }
        ]);

        expect(summary?.accountName).toBe('VISA');
    });

    // The account card is ranked by this aggregate, so it must not depend on which physical card
    // the user has selected. Otherwise switching a tab moves the whole card around the grid.
    it('does not depend on the order the cards arrive in', () => {
        const entries = [
            { accountName: 'UnionPay', state: state(CreditCardRepaymentUiLevel.Overdue, -3) },
            { accountName: 'VISA', state: state(CreditCardRepaymentUiLevel.Upcoming, 8) },
            { accountName: 'JCB', state: state(CreditCardRepaymentUiLevel.Soon, 5) }
        ];

        for (const rotation of [0, 1, 2]) {
            const rotated = [...entries.slice(rotation), ...entries.slice(0, rotation)];
            const summary = aggregateCreditCardRepaymentStates(rotated);

            expect(summary?.accountName).toBe('UnionPay');
            expect(summary?.pendingCount).toBe(3);
        }
    });
});
