import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

const serviceMocks = vi.hoisted(() => ({
    getAllTransactionCategories: vi.fn(),
    getTransactionStatistics: vi.fn()
}));

// Stores read window.location and localStorage when they are loaded and the test environment is node
vi.hoisted(() => {
    const data = new Map<string, string>();
    const storage = {
        getItem: (key: string) => data.has(key) ? data.get(key) as string : null,
        setItem: (key: string, value: string) => { data.set(key, String(value)); },
        removeItem: (key: string) => { data.delete(key); },
        clear: () => { data.clear(); },
        key: (index: number) => Array.from(data.keys())[index] ?? null,
        get length() { return data.size; }
    };

    Object.assign(globalThis, {
        window: { location: { pathname: '/', origin: 'http://localhost', href: 'http://localhost/' }, localStorage: storage, sessionStorage: storage },
        localStorage: storage,
        sessionStorage: storage
    });
});

vi.mock('@/lib/services.ts', () => ({
    default: {
        getAllTransactionCategories: serviceMocks.getAllTransactionCategories,
        getTransactionStatistics: serviceMocks.getTransactionStatistics
    }
}));

import { useAccountsStore } from '@/stores/account.ts';
import { useCreditCardCycleStore } from '@/stores/credit_card_cycle.ts';

import { AccountCategory, AccountType } from '@/core/account.ts';
import { CategoryType } from '@/core/category.ts';
import { DateRange } from '@/core/datetime.ts';
import { Account } from '@/models/account.ts';
import type { AccountInfoResponse } from '@/models/account.ts';
import { getDateRangeByBillingCycleDateType } from '@/lib/datetime.ts';

function cardResponse(balance: string = '-100', overrides?: Partial<AccountInfoResponse>): AccountInfoResponse {
    return {
        id: '100',
        name: 'Test Card',
        parentId: '0',
        category: AccountCategory.CreditCard.type,
        type: AccountType.SingleAccount.type,
        icon: '1',
        iconType: 0,
        color: '000000',
        currency: 'JPY',
        balance,
        comment: '',
        creditCardStatementDate: 5,
        creditCardStatementDateIncludeTransaction: true,
        displayOrder: 1,
        hidden: false,
        ...overrides
    };
}

function expenseCategoryInfo() {
    return {
        id: '200',
        name: 'Food',
        parentId: '0',
        type: CategoryType.Expense,
        icon: '1',
        iconType: 0,
        color: '000000',
        comment: '',
        displayOrder: 1,
        hidden: false,
        subCategories: []
    };
}

describe('useCreditCardCycleStore', () => {
    beforeEach(() => {
        setActivePinia(createPinia());

        serviceMocks.getAllTransactionCategories.mockResolvedValue({
            data: {
                success: true,
                result: {
                    [CategoryType.Expense]: [expenseCategoryInfo()],
                    [CategoryType.Income]: [],
                    [CategoryType.Transfer]: []
                }
            }
        });
    });

    it('loads categories before classifying statistics items and splits the balance into previous/current', async () => {
        const subject = { statementDate: 5, includeStatementDate: true };
        const currentRange = getDateRangeByBillingCycleDateType(DateRange.CurrentBillingCycle.type, 1, 1, subject.statementDate, subject.includeStatementDate)!;

        serviceMocks.getTransactionStatistics.mockImplementation(({ startTime }: { startTime: number }) => {
            const amount = startTime === currentRange.minTime ? '30' : '0';

            return Promise.resolve({
                data: {
                    success: true,
                    result: {
                        startTime,
                        endTime: 0,
                        items: [{ categoryId: '200', accountId: '100', amount }]
                    }
                }
            });
        });

        const accountsStore = useAccountsStore();
        accountsStore.loadAccountList([Account.of(cardResponse())]);

        const store = useCreditCardCycleStore();
        await store.loadCreditCardCycleAmounts(false);

        expect(serviceMocks.getAllTransactionCategories).toHaveBeenCalledTimes(1);

        // The card owes ¥100 in total and newly spent ¥30 this cycle, so the carried-over
        // previous amount is 100 - 30 = 70 (not the previous cycle's own net spending).
        expect(store.currentCycleAmounts['100']!.toString()).toBe('30');
        expect(store.previousCycleAmounts['100']!.toString()).toBe('70');
    });

    it('shows the whole balance as previous unsettled when the card has no statement date', async () => {
        serviceMocks.getTransactionStatistics.mockResolvedValue({
            data: {
                success: true,
                result: { startTime: 0, endTime: 0, items: [] }
            }
        });

        const accountsStore = useAccountsStore();
        accountsStore.loadAccountList([Account.of(cardResponse('-400', { creditCardStatementDate: undefined }))]);

        const store = useCreditCardCycleStore();
        await store.loadCreditCardCycleAmounts(false);

        expect(store.currentCycleAmounts['100']!.toString()).toBe('0');
        expect(store.previousCycleAmounts['100']!.toString()).toBe('400');
    });
});
