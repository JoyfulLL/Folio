import { describe, expect, it } from 'vitest';

import { buildMonthOption, buildMonthsEndingAt, shiftMonthOffset } from './list-page-data';

const now = new Date(2026, 11, 13, 12, 0, 0);

describe('transaction list month navigation', () => {
    it('builds the current month range', () => {
        const month = buildMonthOption(0, now);

        expect(month.offset).toBe(0);
        expect(month.start).toBe('2026-12-01');
        expect(month.end).toBe('2026-12-31');
        expect(month.label).toBe('December 2026');
    });

    it('builds a future month range before that month arrives', () => {
        const month = buildMonthOption(1, now);

        expect(month.offset).toBe(1);
        expect(month.start).toBe('2027-01-01');
        expect(month.end).toBe('2027-01-31');
        expect(month.label).toBe('January 2027');
    });

    it('allows the next button to keep moving into future months', () => {
        expect(shiftMonthOffset(0, 1)).toBe(1);
        expect(shiftMonthOffset(1, 1)).toBe(2);
        expect(shiftMonthOffset(2, -1)).toBe(1);
    });

    it('keeps the selected month in the sidebar window', () => {
        const months = buildMonthsEndingAt(1, now);

        expect(months).toHaveLength(12);
        expect(months[0]?.offset).toBe(1);
        expect(months[1]?.offset).toBe(0);
        expect(months.some((option) => option.offset === 1)).toBe(true);
    });
});
