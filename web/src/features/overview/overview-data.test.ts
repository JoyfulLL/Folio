import { describe, expect, it } from 'vitest';

import { TODAY, heatmapDateRange } from './overview-data';

describe('heatmapDateRange', () => {
    it('ends at the last day of the current month, not at today', () => {
        const range = heatmapDateRange(12);
        const lastDayOfMonth = new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 0);

        expect(range.end.getFullYear()).toBe(lastDayOfMonth.getFullYear());
        expect(range.end.getMonth()).toBe(lastDayOfMonth.getMonth());
        expect(range.end.getDate()).toBe(lastDayOfMonth.getDate());
        expect(range.end.getTime()).toBeGreaterThanOrEqual(
            new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate()).getTime(),
        );
    });

    it('starts at the first day of the requested number of months', () => {
        const range = heatmapDateRange(12);
        const expectedStart = new Date(TODAY.getFullYear(), TODAY.getMonth() - 11, 1);

        expect(range.start.getTime()).toBe(expectedStart.getTime());
        expect(range.start.getDate()).toBe(1);
    });
});
