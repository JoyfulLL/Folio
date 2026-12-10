import { describe, expect, it } from 'vitest';

import { centsToString, centsToNumber, formatMoney, majorToCents, sumCents } from './money';

describe('money helpers', () => {
    it('converts backend integer cents to major units', () => {
        expect(centsToNumber('1250')).toBe(12.5);
        expect(centsToNumber(100)).toBe(1);
        expect(centsToNumber('not-a-number')).toBe(0);
    });

    it('formats backend cents with the requested currency', () => {
        expect(formatMoney(1250, 'USD')).toContain('12.50');
        expect(formatMoney('-1250', 'CNY')).toContain('12.50');
    });

    it('falls back instead of throwing on unset or malformed currency codes', () => {
        expect(formatMoney(1250, '---')).toContain('12.50');
        expect(formatMoney(1250, '')).toContain('12.50');
        expect(formatMoney(1250, 'usd')).toContain('12.50');
    });

    it('sums cent strings without floating-point drift', () => {
        expect(sumCents(['1000', '250', null, undefined])).toBe(1250);
        expect(sumCents(['9007199254740993', 7])).toBe(9007199254741000);
    });

    it('converts form amounts to and from cents', () => {
        expect(majorToCents('12.345')).toBe(1235);
        expect(centsToString(1250)).toBe('12.50');
    });
});
