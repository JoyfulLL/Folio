import { describe, expect, it } from 'vitest';
import { parseDelimited } from './csv';

describe('parseDelimited', () => {
    it('parses CSV rows with quoted cells and escaped quotes', () => {
        expect(parseDelimited('date,desc,amount\n2026-12-01,"Lunch, ""set""",12.50', ',')).toEqual([
            ['date', 'desc', 'amount'],
            ['2026-12-01', 'Lunch, "set"', '12.50'],
        ]);
    });

    it('parses tab-separated rows and ignores blank lines', () => {
        expect(parseDelimited('a\tb\n\n1\t2\n', '\t')).toEqual([
            ['a', 'b'],
            ['1', '2'],
        ]);
    });
});
