import { describe, expect, it } from 'vitest';

import { TransactionType } from '@/core/transaction.ts';
import type { AccountInfoResponse } from '@/models/account.ts';
import { Transaction, type TransactionInfoResponse } from '@/models/transaction.ts';

import { getTransactionBalanceAccountSide } from '../transaction.ts';

function createAccountResponse(id: string, parentId: string = '0'): AccountInfoResponse {
    return {
        id: id,
        name: 'Account ' + id,
        parentId: parentId,
        category: 1,
        type: 1,
        icon: '1',
        iconType: 0,
        color: '000000',
        currency: 'CNY',
        balance: '0',
        comment: '',
        displayOrder: 1,
        hidden: false
    };
}

function createTransactionResponse(overrides?: Partial<TransactionInfoResponse>): TransactionInfoResponse {
    return {
        id: '1',
        timeSequenceId: '1700000000000',
        type: TransactionType.Expense,
        categoryId: '1',
        time: 1700000000,
        utcOffset: 0,
        sourceAccountId: '101',
        sourceAccount: createAccountResponse('101'),
        destinationAccountId: '0',
        sourceAmount: 1000,
        destinationAmount: 0,
        hideAmount: false,
        tagIds: [],
        comment: '',
        editable: true,
        ...overrides
    };
}

describe('transaction account balance helpers', () => {
    it('copies closing balances from transaction response', () => {
        const transaction = Transaction.of(createTransactionResponse({
            type: TransactionType.Transfer,
            destinationAccountId: '202',
            destinationAccount: createAccountResponse('202'),
            sourceAccountBalance: '9000',
            destinationAccountBalance: '2500'
        }));

        expect(transaction.sourceAccountBalance).toBe('9000');
        expect(transaction.destinationAccountBalance).toBe('2500');

        const plainTransaction = Transaction.of(createTransactionResponse());
        expect(plainTransaction.sourceAccountBalance).toBe('');
        expect(plainTransaction.destinationAccountBalance).toBe('');
    });

    it('always uses source account balance for non-transfer transactions', () => {
        const transaction = Transaction.of(createTransactionResponse({
            sourceAccountBalance: '1000',
            destinationAccountBalance: '2000'
        }));

        expect(getTransactionBalanceAccountSide(transaction, { '101': true }, 1)).toBe('source');
    });

    it('uses source account balance when no account is selected', () => {
        const transaction = Transaction.of(createTransactionResponse({
            type: TransactionType.Transfer,
            destinationAccountId: '202',
            destinationAccount: createAccountResponse('202'),
            sourceAccountBalance: '1000',
            destinationAccountBalance: '2000'
        }));

        expect(getTransactionBalanceAccountSide(transaction, {}, 0)).toBe('source');
    });

    it('uses destination account balance when only destination account is selected', () => {
        const transaction = Transaction.of(createTransactionResponse({
            type: TransactionType.Transfer,
            destinationAccountId: '202',
            destinationAccount: createAccountResponse('202', '200'),
            sourceAccountBalance: '1000',
            destinationAccountBalance: '2000'
        }));

        expect(getTransactionBalanceAccountSide(transaction, { '202': true }, 1)).toBe('destination');
        expect(getTransactionBalanceAccountSide(transaction, { '200': true }, 1)).toBe('destination');
    });

    it('uses source account balance when source account is selected', () => {
        const transaction = Transaction.of(createTransactionResponse({
            type: TransactionType.Transfer,
            destinationAccountId: '202',
            destinationAccount: createAccountResponse('202'),
            sourceAccountBalance: '1000',
            destinationAccountBalance: '2000'
        }));

        expect(getTransactionBalanceAccountSide(transaction, { '101': true }, 1)).toBe('source');
        expect(getTransactionBalanceAccountSide(transaction, { '101': true, '202': true }, 2)).toBe('source');
    });

    it('uses source account balance for transfer between the same account', () => {
        const transaction = Transaction.of(createTransactionResponse({
            type: TransactionType.Transfer,
            destinationAccountId: '101',
            destinationAccount: createAccountResponse('101'),
            sourceAccountBalance: '1000',
            destinationAccountBalance: '1000'
        }));

        expect(getTransactionBalanceAccountSide(transaction, { '101': true }, 1)).toBe('source');
    });
});
