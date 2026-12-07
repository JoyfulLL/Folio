import moment from 'moment-timezone';
import type { TransactionInfoResponse } from '@/api/types';
import { formatMoney } from '@/shared/lib/money';

export const TRANSACTION_TYPE_MODIFY_BALANCE = 1;
export const TRANSACTION_TYPE_INCOME = 2;
export const TRANSACTION_TYPE_EXPENSE = 3;
export const TRANSACTION_TYPE_TRANSFER = 4;

export type TransactionViewType = 'modify-balance' | 'income' | 'expense' | 'transfer';

export function getTransactionViewType(transaction: TransactionInfoResponse): TransactionViewType {
    switch (transaction.type) {
        case TRANSACTION_TYPE_INCOME:
            return 'income';
        case TRANSACTION_TYPE_EXPENSE:
            return 'expense';
        case TRANSACTION_TYPE_TRANSFER:
            return 'transfer';
        default:
            return 'modify-balance';
    }
}

export function getTransactionMoment(transaction: TransactionInfoResponse): moment.Moment {
    return moment.unix(transaction.time).utcOffset(transaction.utcOffset);
}

export function formatTransactionDate(transaction: TransactionInfoResponse): string {
    return getTransactionMoment(transaction).format('YYYY-MM-DD');
}

export function formatTransactionTime(transaction: TransactionInfoResponse): string {
    return getTransactionMoment(transaction).format('HH:mm');
}

export function formatTransactionZone(transaction: TransactionInfoResponse): string {
    const offset = transaction.utcOffset;
    if (!offset) {
        return 'UTC';
    }
    const sign = offset > 0 ? '+' : '-';
    const hours = Math.floor(Math.abs(offset) / 60);
    const minutes = Math.abs(offset) % 60;
    return minutes ? `UTC${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}` : `UTC${sign}${String(hours).padStart(2, '0')}`;
}

export function getTransactionAmount(transaction: TransactionInfoResponse): string {
    return transaction.sourceAmount;
}

export function getTransactionDisplayAmount(transaction: TransactionInfoResponse): string {
    const amount = Number.parseFloat(getTransactionAmount(transaction));
    const value = Number.isFinite(amount) ? amount : 0;
    return formatMoney(value);
}

export interface TransactionDayGroup {
    date: string;
    items: TransactionInfoResponse[];
}

export function groupTransactionsByDay(transactions: TransactionInfoResponse[]): TransactionDayGroup[] {
    const groups = new Map<string, TransactionInfoResponse[]>();
    for (const transaction of transactions) {
        const date = formatTransactionDate(transaction);
        const items = groups.get(date);
        if (items) {
            items.push(transaction);
        } else {
            groups.set(date, [transaction]);
        }
    }
    return Array.from(groups, ([date, items]) => ({ date, items })).sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function formatDayLabel(date: string): string {
    return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(
        new Date(`${date}T00:00:00`),
    );
}

export function formatWeekday(date: string): string {
    return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date(`${date}T00:00:00`));
}
