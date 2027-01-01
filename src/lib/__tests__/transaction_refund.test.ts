import { describe, expect, it } from 'vitest';

import { TransactionType } from '@/core/transaction.ts';
import { Transaction } from '@/models/transaction.ts';

import { getTransactionRefundableAmount, isTransactionRefundable, setTransactionModelAsRefund } from '../transaction.ts';

function createExpenseTransaction(amount: number, refundedAmount: number = 0, editable: boolean = true): Transaction {
    const transaction = Transaction.createNewTransaction(TransactionType.Expense, 1700000000, 'UTC', 0);
    transaction.id = '1';
    transaction.sourceAmount = amount;
    transaction.refundedAmount = refundedAmount;
    transaction.editable = editable;
    transaction.sourceAccountId = '10';
    transaction.comment = 'lunch';
    transaction.tagIds = ['100'];
    return transaction;
}

describe('transaction refund helpers', () => {
    it('calculates remaining refundable amount and never returns negative value', () => {
        expect(getTransactionRefundableAmount(createExpenseTransaction(10000, 3000))).toBe(7000);
        expect(getTransactionRefundableAmount(createExpenseTransaction(10000, 10000))).toBe(0);
        expect(getTransactionRefundableAmount(createExpenseTransaction(10000, 15000))).toBe(0);

        const income = Transaction.createNewTransaction(TransactionType.Income, 1700000000, 'UTC', 0);
        expect(getTransactionRefundableAmount(income)).toBe(0);
    });

    it('only allows refunding an editable expense with remaining refundable amount', () => {
        expect(isTransactionRefundable(createExpenseTransaction(10000, 3000))).toBe(true);
        expect(isTransactionRefundable(createExpenseTransaction(10000, 10000))).toBe(false);
        expect(isTransactionRefundable(createExpenseTransaction(10000, 0, false))).toBe(false);
    });

    it('turns a new transaction into a refund of the original expense', () => {
        const originalTransaction = createExpenseTransaction(10000, 3000);
        const refund = Transaction.createNewTransaction(TransactionType.Expense, 0, 'UTC', 0);
        refund.id = '1';
        refund.tagIds = ['999'];

        setTransactionModelAsRefund(refund, originalTransaction, 1700003600, 'UTC');

        expect(refund.type).toBe(TransactionType.Income);
        // the id is reset by the caller, the helper only fills the refund data
        expect(refund.id).toBe('1');
        expect(refund.originalTransactionId).toBe('1');
        expect(refund.sourceAmount).toBe(7000);
        expect(refund.sourceAccountId).toBe('10');
        expect(refund.comment).toBe('lunch');
        expect(refund.tagIds).toEqual([]);
        expect(refund.time).toBe(1700003600);
        expect(refund.utcOffset).toBe(0);

        const createRequest = refund.toCreateRequest('session');
        expect(createRequest.originalTransactionId).toBe('1');

        const modifyRequest = refund.toModifyRequest();
        expect(modifyRequest.originalTransactionId).toBe('1');
    });

    it('does not submit refund relationship for non-income transaction', () => {
        const transaction = Transaction.createNewTransaction(TransactionType.Income, 1700000000, 'UTC', 0);
        transaction.originalTransactionId = '1';
        transaction.type = TransactionType.Expense;

        // the backend field is an integer serialized as string, so non-refund transactions must send "0" instead of an empty string
        expect(transaction.toCreateRequest('session').originalTransactionId).toBe('0');
        expect(transaction.toModifyRequest().originalTransactionId).toBe('0');
    });

    it('loads refund fields from transaction detail response', () => {
        const expense = Transaction.of({
            id: '1',
            timeSequenceId: '1',
            type: TransactionType.Expense,
            categoryId: '3',
            time: 1700000000,
            utcOffset: 0,
            sourceAccountId: '10',
            destinationAccountId: '0',
            sourceAmount: 10000,
            destinationAmount: 0,
            hideAmount: false,
            tagIds: [],
            comment: '',
            editable: true,
            refundedAmount: 4000,
            refunds: [{
                id: '2',
                timeSequenceId: '2',
                type: TransactionType.Income,
                categoryId: '4',
                time: 1700003600,
                utcOffset: 0,
                sourceAccountId: '10',
                destinationAccountId: '0',
                sourceAmount: 4000,
                destinationAmount: 0,
                hideAmount: false,
                tagIds: [],
                comment: '',
                editable: true,
                originalTransactionId: '1'
            }]
        });

        expect(expense.refundedAmount).toBe(4000);
        expect(expense.refunds?.length).toBe(1);
        expect(expense.refunds?.[0]?.originalTransactionId).toBe('1');
        expect(getTransactionRefundableAmount(expense)).toBe(6000);

        // an expense transaction itself is not a refund, even if it has refund transactions
        expect(expense.originalTransactionId).toBe('');
        expect(Transaction.of(expense).refundedAmount).toBe(4000);
        expect(Transaction.of(expense.refunds![0]!).originalTransactionId).toBe('1');
    });
});
