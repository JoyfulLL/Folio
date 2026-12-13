export interface MonthOption {
    /** Month offset from the current month: 0 = current, positive = future, negative = past. */
    readonly offset: number;
    readonly label: string;
    readonly start: string;
    readonly end: string;
    readonly startTime: number;
    readonly endTime: number;
}

export const MONTH_COUNT = 12;

export function buildMonthOption(monthOffset: number, now = new Date()): MonthOption {
    const date = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const year = date.getFullYear();
    const month = date.getMonth();
    const pad = (value: number) => String(value).padStart(2, '0');

    return {
        offset: monthOffset,
        label: new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date),
        start: `${year}-${pad(month + 1)}-01`,
        end: `${year}-${pad(month + 1)}-${pad(new Date(year, month + 1, 0).getDate())}`,
        startTime: Math.floor(new Date(year, month, 1).getTime() / 1000),
        endTime: Math.floor(new Date(year, month + 1, 1).getTime() / 1000) - 1,
    };
}

/** Builds the sidebar window, newest month first, ending at the selected month. */
export function buildMonthsEndingAt(monthOffset: number, now = new Date()): MonthOption[] {
    return Array.from({ length: MONTH_COUNT }, (_, index) => buildMonthOption(monthOffset - index, now));
}

/** `delta` follows arrow direction: +1 moves to the next month, even into the future. */
export function shiftMonthOffset(monthOffset: number, delta: number): number {
    return monthOffset + delta;
}
