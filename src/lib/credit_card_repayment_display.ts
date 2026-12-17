import type { BigDecimal } from '@/core/numeral.ts';
import { CreditCardRepaymentStatusSource, type CreditCardRepaymentStatusResponse } from '@/models/credit_card_repayment_status.ts';

// The repayment reminder states shown on the account cards. The levels are ordered by urgency:
// a card only becomes loud when the user actually has to act, so that the quiet majority of
// cards never competes for attention with the one that is overdue.
export enum CreditCardRepaymentUiLevel {
    // The card has no usable statement date / repayment rule, so nothing can be said about it
    NotConfigured = 'notConfigured',
    // Nothing is owed for the closed billing cycles, so there is nothing to repay
    NoBill = 'noBill',
    // The bill of the current cycle has been repaid (detected automatically or marked manually)
    Paid = 'paid',
    // A bill is owed and its repayment date is still far away
    Upcoming = 'upcoming',
    // A bill is owed and its repayment date is within SOON_DAYS
    Soon = 'soon',
    // A bill is owed and its repayment date is within URGENT_DAYS
    Urgent = 'urgent',
    // A bill is owed and has to be repaid today
    DueToday = 'dueToday',
    // A bill is owed and its repayment date has already passed
    Overdue = 'overdue'
}

// A bill is considered "soon" when its repayment date is within this many days
export const CREDIT_CARD_REPAYMENT_SOON_DAYS = 7;
// A bill is considered "urgent" when its repayment date is within this many days
export const CREDIT_CARD_REPAYMENT_URGENT_DAYS = 2;

// Levels that mean the card still has an unpaid bill.
export const CREDIT_CARD_REPAYMENT_PENDING_LEVELS: CreditCardRepaymentUiLevel[] = [
    CreditCardRepaymentUiLevel.Upcoming,
    CreditCardRepaymentUiLevel.Soon,
    CreditCardRepaymentUiLevel.Urgent,
    CreditCardRepaymentUiLevel.DueToday,
    CreditCardRepaymentUiLevel.Overdue
];

// Levels worth showing on a card. NotConfigured and NoBill carry no information the user is
// looking for, so they render nothing instead of a grey badge on every card.
export const CREDIT_CARD_REPAYMENT_VISIBLE_LEVELS: CreditCardRepaymentUiLevel[] = [
    CreditCardRepaymentUiLevel.Paid,
    ...CREDIT_CARD_REPAYMENT_PENDING_LEVELS
];

export const CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY: Record<CreditCardRepaymentUiLevel, number> = {
    [CreditCardRepaymentUiLevel.NotConfigured]: 0,
    [CreditCardRepaymentUiLevel.NoBill]: 1,
    [CreditCardRepaymentUiLevel.Paid]: 2,
    [CreditCardRepaymentUiLevel.Upcoming]: 3,
    [CreditCardRepaymentUiLevel.Soon]: 4,
    [CreditCardRepaymentUiLevel.Urgent]: 5,
    [CreditCardRepaymentUiLevel.DueToday]: 6,
    [CreditCardRepaymentUiLevel.Overdue]: 7
};

export interface CreditCardRepaymentRules {
    // Day of month of the statement date, 1 - 31
    statementDate?: number | null;
    // 1 = N days after the statement date, 2 = a fixed day of month, other = invalid
    repaymentDateType?: number | null;
    repaymentDaysAfterStatement?: number | null;
    repaymentDayOfMonth?: number | null;
}

export interface CreditCardRepaymentUiState {
    level: CreditCardRepaymentUiLevel;
    // Numeric YYYYMMDD repayment date this state refers to, 0 when it cannot be resolved
    scheduledDate: number;
    // Calendar days from today until the repayment date, negative when it has already passed
    daysLeft: number;
    // True when the repayment was marked by hand instead of detected from a repayment transaction
    manual: boolean;
}

export interface CreditCardRepaymentUiStateOptions {
    // The amount still owed from the closed billing cycles. When it is undefined the caller has
    // no billing cycle data, so an overdue state cannot be told apart from a paid one and is
    // never reported.
    amountOwed?: BigDecimal | null;
    now?: Date;
}

const MILLISECONDS_PER_DAY = 86400000;

const NOT_CONFIGURED_STATE: CreditCardRepaymentUiState = {
    level: CreditCardRepaymentUiLevel.NotConfigured,
    scheduledDate: 0,
    daysLeft: 0,
    manual: false
};

export function numericDateToDay(numericDate: number | null | undefined): Date | null {
    if (!numericDate) {
        return null;
    }

    const year = Math.floor(numericDate / 10000);
    const month = Math.floor(numericDate / 100) % 100;
    const day = numericDate % 100;

    if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
        return null;
    }

    return new Date(Date.UTC(year, month - 1, day));
}

export function dayToNumericDate(day: Date | null | undefined): number {
    if (!day) {
        return 0;
    }

    return day.getUTCFullYear() * 10000 + (day.getUTCMonth() + 1) * 100 + day.getUTCDate();
}

// Today in the user's own calendar, expressed as a UTC midnight so that all comparisons are
// plain whole-day arithmetic and cannot be skewed by daylight saving time.
export function getTodayDay(now: Date = new Date()): Date {
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function getFirstDayOfMonth(day: Date): Date {
    return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1));
}

// Shift a day by whole months. Days that do not exist in the target month overflow into the
// next one (a statement date of the 31st lands on the 2nd or 3rd of March), which mirrors the
// normalization the backend applies when it builds billing cycles.
function shiftMonths(day: Date, months: number): Date {
    return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + months, day.getUTCDate()));
}

function addDays(day: Date, days: number): Date {
    return new Date(day.getTime() + days * MILLISECONDS_PER_DAY);
}

export function diffDays(from: Date, to: Date): number {
    return Math.round((from.getTime() - to.getTime()) / MILLISECONDS_PER_DAY);
}

// The day of month of the statement date, normalized the same way the backend normalizes it.
function getStatementDayOfMonth(firstOfMonth: Date, statementDate: number): Date {
    return new Date(Date.UTC(firstOfMonth.getUTCFullYear(), firstOfMonth.getUTCMonth(), statementDate));
}

export function hasCreditCardRepaymentRules(rules: CreditCardRepaymentRules | null | undefined): boolean {
    if (!rules || !rules.statementDate) {
        return false;
    }

    if (rules.repaymentDateType === 1) {
        return !!rules.repaymentDaysAfterStatement && rules.repaymentDaysAfterStatement >= 1;
    } else if (rules.repaymentDateType === 2) {
        return !!rules.repaymentDayOfMonth && rules.repaymentDayOfMonth >= 1;
    }

    return false;
}

// Mirror of the backend's GetCreditCardRepaymentTimeByStatementTime: a repayment date is either
// a fixed number of days after the statement date, or a fixed day of month that always falls
// after it.
export function getRepaymentDayFromStatement(statementDay: Date, rules: CreditCardRepaymentRules): Date | null {
    if (!hasCreditCardRepaymentRules(rules)) {
        return null;
    }

    if (rules.repaymentDateType === 1) {
        return addDays(statementDay, rules.repaymentDaysAfterStatement as number);
    }

    const repaymentDayOfMonth = rules.repaymentDayOfMonth as number;
    const firstOfMonth = getFirstDayOfMonth(statementDay);

    if (repaymentDayOfMonth > statementDay.getUTCDate()) {
        return addDays(firstOfMonth, repaymentDayOfMonth - 1);
    }

    return addDays(shiftMonths(firstOfMonth, 1), repaymentDayOfMonth - 1);
}

// Repayment date of the most recently issued bill, i.e. the one the user has to pay now. It may
// already be in the past, which is exactly what makes an overdue card recognizable.
export function getBillRepaymentDay(rules: CreditCardRepaymentRules, today: Date): Date | null {
    if (!hasCreditCardRepaymentRules(rules)) {
        return null;
    }

    const firstOfMonth = getFirstDayOfMonth(today);

    for (let monthOffset = 0; monthOffset >= -3; monthOffset--) {
        const statementDay = getStatementDayOfMonth(shiftMonths(firstOfMonth, monthOffset), rules.statementDate as number);

        if (statementDay.getTime() <= today.getTime()) {
            return getRepaymentDayFromStatement(statementDay, rules);
        }
    }

    return null;
}

// Earliest repayment date that has not passed yet. This is the cycle the backend reports as the
// current one, and it is the only date available when no billing cycle amounts are loaded.
export function getNextRepaymentDay(rules: CreditCardRepaymentRules, today: Date): Date | null {
    if (!hasCreditCardRepaymentRules(rules)) {
        return null;
    }

    const firstOfMonth = getFirstDayOfMonth(today);

    for (let monthOffset = -2; monthOffset <= 2; monthOffset++) {
        const statementDay = getStatementDayOfMonth(firstOfMonth, rules.statementDate as number);
        const repaymentDay = getRepaymentDayFromStatement(shiftMonths(statementDay, monthOffset), rules);

        if (repaymentDay && repaymentDay.getTime() >= today.getTime()) {
            return repaymentDay;
        }
    }

    return null;
}

function getPendingLevel(daysLeft: number): CreditCardRepaymentUiLevel {
    if (daysLeft <= 0) {
        return CreditCardRepaymentUiLevel.DueToday;
    } else if (daysLeft <= CREDIT_CARD_REPAYMENT_URGENT_DAYS) {
        return CreditCardRepaymentUiLevel.Urgent;
    } else if (daysLeft <= CREDIT_CARD_REPAYMENT_SOON_DAYS) {
        return CreditCardRepaymentUiLevel.Soon;
    }

    return CreditCardRepaymentUiLevel.Upcoming;
}

function buildState(level: CreditCardRepaymentUiLevel, repaymentDay: Date | null, today: Date, manual = false): CreditCardRepaymentUiState {
    return {
        level,
        scheduledDate: dayToNumericDate(repaymentDay),
        daysLeft: repaymentDay ? diffDays(repaymentDay, today) : 0,
        manual
    };
}

export function buildCreditCardRepaymentUiState(
    rules: CreditCardRepaymentRules | null | undefined,
    status: CreditCardRepaymentStatusResponse | null | undefined,
    options: CreditCardRepaymentUiStateOptions = {}
): CreditCardRepaymentUiState {
    const today = getTodayDay(options.now);

    if (!hasCreditCardRepaymentRules(rules)) {
        return { ...NOT_CONFIGURED_STATE };
    }

    const billDay = getBillRepaymentDay(rules as CreditCardRepaymentRules, today);
    const nextDay = getNextRepaymentDay(rules as CreditCardRepaymentRules, today);

    if (status?.paid) {
        const paidDay = numericDateToDay(status.scheduledDate) ?? nextDay ?? billDay;

        return buildState(CreditCardRepaymentUiLevel.Paid, paidDay, today, status.source === CreditCardRepaymentStatusSource.Manual);
    }

    const amountOwed = options.amountOwed;

    // No billing cycle data: only the upcoming repayment date can be trusted, because an unpaid
    // bill and a fully repaid one look the same without the amount.
    if (amountOwed === undefined || amountOwed === null) {
        const targetDay = nextDay;

        if (!targetDay) {
            return { ...NOT_CONFIGURED_STATE };
        }

        return buildState(getPendingLevel(diffDays(targetDay, today)), targetDay, today);
    }

    if (!amountOwed.isPositive()) {
        return buildState(CreditCardRepaymentUiLevel.NoBill, nextDay ?? billDay, today);
    }

    const targetDay = billDay ?? nextDay;

    if (!targetDay) {
        return { ...NOT_CONFIGURED_STATE };
    }

    const daysLeft = diffDays(targetDay, today);

    return buildState(daysLeft < 0 ? CreditCardRepaymentUiLevel.Overdue : getPendingLevel(daysLeft), targetDay, today);
}

export function isCreditCardRepaymentPending(state: CreditCardRepaymentUiState | null | undefined): boolean {
    return !!state && CREDIT_CARD_REPAYMENT_PENDING_LEVELS.includes(state.level);
}

export function isCreditCardRepaymentVisible(state: CreditCardRepaymentUiState | null | undefined): boolean {
    return !!state && CREDIT_CARD_REPAYMENT_VISIBLE_LEVELS.includes(state.level);
}

export interface CreditCardRepaymentStateEntry {
    accountName: string;
    state: CreditCardRepaymentUiState;
}

export interface CreditCardRepaymentStateSummary {
    state: CreditCardRepaymentUiState;
    // Name of the card the state was taken from. It is only needed when a card groups several
    // physical cards, because then the badge has to say which one is due.
    accountName: string;
    // Number of cards that still have an unpaid bill
    pendingCount: number;
}

// Merge the states of all physical cards of one account, e.g. when the "All" tab of a shared
// limit card is active. The most urgent card wins so that a reminder is never hidden behind a
// calm sibling.
export function aggregateCreditCardRepaymentStates(entries: CreditCardRepaymentStateEntry[]): CreditCardRepaymentStateSummary | null {
    const candidates = entries.filter(entry => !!entry.state);

    if (!candidates.length) {
        return null;
    }

    let mostUrgent: CreditCardRepaymentStateEntry = candidates[0]!;

    for (const candidate of candidates.slice(1)) {
        const candidatePriority = CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY[candidate.state.level];
        const currentPriority = CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY[mostUrgent.state.level];

        if (candidatePriority > currentPriority
            || (candidatePriority === currentPriority && candidate.state.daysLeft < mostUrgent.state.daysLeft)) {
            mostUrgent = candidate;
        }
    }

    return {
        state: mostUrgent.state,
        accountName: mostUrgent.accountName,
        pendingCount: candidates.filter(candidate => isCreditCardRepaymentPending(candidate.state)).length
    };
}
