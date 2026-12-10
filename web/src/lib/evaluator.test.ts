import { describe, expect, it } from 'vitest';

import { evaluateExpressionToAmount } from './evaluator';

describe('amount expression evaluator', () => {
    it('evaluates arithmetic expressions into integer cents', () => {
        expect(evaluateExpressionToAmount('1 + 2 * 3')?.toSafeIntegerNumber()).toBe(700);
        expect(evaluateExpressionToAmount('(10 - 2.5) / 2')?.toSafeIntegerNumber()).toBe(375);
    });

    it('returns undefined for invalid expressions', () => {
        expect(evaluateExpressionToAmount('1 +')).toBeUndefined();
        expect(evaluateExpressionToAmount('2 & 3')).toBeUndefined();
    });
});
