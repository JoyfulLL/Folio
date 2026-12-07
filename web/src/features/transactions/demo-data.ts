import {
    mdiCartOutline,
    mdiCashMultiple,
    mdiFlashOutline,
    mdiHomeCity,
    mdiMovieOpenOutline,
    mdiPlayCircleOutline,
    mdiShoppingOutline,
    mdiSilverwareForkKnife,
    mdiTrainCar,
} from '@mdi/js';

export interface TransactionCategory {
    name: string;
    icon: string;
    color: string;
}

export interface DemoTransaction {
    id: number;
    date: string;
    time: string;
    timeZone: string;
    type: 'income' | 'expense' | 'transfer' | 'modify-balance';
    category: TransactionCategory | null;
    amount: number;
    account: string;
    toAccount?: string;
    tags: string[];
    description?: string;
    hasPicture?: boolean;
}

const CATEGORY = {
    rent: { name: 'Rent', icon: mdiHomeCity, color: '#e07a3f' },
    groceries: { name: 'Groceries', icon: mdiCartOutline, color: '#4f8fbf' },
    dining: { name: 'Dining', icon: mdiSilverwareForkKnife, color: '#d9a036' },
    transport: { name: 'Transport', icon: mdiTrainCar, color: '#7c8bd1' },
    salary: { name: 'Salary', icon: mdiCashMultiple, color: '#3ba191' },
    utilities: { name: 'Utilities', icon: mdiFlashOutline, color: '#c46b8e' },
    shopping: { name: 'Shopping', icon: mdiShoppingOutline, color: '#b3652c' },
    entertainment: { name: 'Entertainment', icon: mdiMovieOpenOutline, color: '#8a7cc4' },
    subscription: { name: 'Subscription', icon: mdiPlayCircleOutline, color: '#5f9ea0' },
};

const ACCOUNT = {
    cash: 'Cash Wallet',
    bank: 'Bank of Tokyo',
    card: 'SMBC Card',
    paypay: 'PayPay',
};

export const EXPENSE_CATEGORIES: TransactionCategory[] = [
    CATEGORY.rent,
    CATEGORY.groceries,
    CATEGORY.dining,
    CATEGORY.transport,
    CATEGORY.utilities,
    CATEGORY.shopping,
    CATEGORY.entertainment,
    CATEGORY.subscription,
];

export const INCOME_CATEGORIES: TransactionCategory[] = [CATEGORY.salary];

export const ACCOUNT_NAMES: string[] = [ACCOUNT.cash, ACCOUNT.bank, ACCOUNT.card, ACCOUNT.paypay];

export const TIMEZONE_OPTIONS: string[] = [
    'UTC+09 (Asia/Tokyo)',
    'UTC+08 (Asia/Shanghai)',
    'UTC+07 (Asia/Bangkok)',
    'UTC+00 (UTC)',
    'UTC-05 (America/New_York)',
    'UTC-08 (America/Los_Angeles)',
];

export const DEMO_TRANSACTIONS: DemoTransaction[] = [
    { id: 1, date: '2026-12-07', time: '08:12', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.dining, amount: 780, account: ACCOUNT.cash, tags: ['Breakfast'], description: 'Morning set at Komeda' },
    { id: 2, date: '2026-12-07', time: '09:40', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.transport, amount: 214, account: ACCOUNT.paypay, tags: [], description: 'JR Yamanote line' },
    { id: 3, date: '2026-12-07', time: '12:35', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.groceries, amount: 3240, account: ACCOUNT.card, tags: ['Weekly'], description: 'Seiyu super market' },
    { id: 4, date: '2026-12-07', time: '15:05', timeZone: 'UTC+09', type: 'transfer', category: null, amount: 50000, account: ACCOUNT.bank, toAccount: ACCOUNT.paypay, tags: [] },
    { id: 5, date: '2026-12-07', time: '19:22', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.entertainment, amount: 1900, account: ACCOUNT.card, tags: ['Movie'], description: 'Toho Cinemas', hasPicture: true },
    { id: 6, date: '2026-12-06', time: '07:55', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.groceries, amount: 1860, account: ACCOUNT.paypay, tags: [], description: 'Lawson' },
    { id: 7, date: '2026-12-06', time: '12:10', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.dining, amount: 1450, account: ACCOUNT.card, tags: ['Lunch'], description: 'Ramen with team' },
    { id: 8, date: '2026-12-06', time: '18:30', timeZone: 'UTC+09', type: 'income', category: CATEGORY.salary, amount: 385000, account: ACCOUNT.bank, tags: ['November'], description: 'Monthly salary' },
    { id: 9, date: '2026-12-05', time: '10:02', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.utilities, amount: 6890, account: ACCOUNT.bank, tags: ['Fixed'], description: 'Tokyo Electric Power' },
    { id: 10, date: '2026-12-05', time: '13:47', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.shopping, amount: 12800, account: ACCOUNT.card, tags: ['Winter'], description: 'Uniqlo down jacket' },
    { id: 11, date: '2026-12-05', time: '21:15', timeZone: 'UTC+09', type: 'modify-balance', category: null, amount: 2500, account: ACCOUNT.cash, tags: [] },
    { id: 12, date: '2026-12-04', time: '09:20', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.subscription, amount: 1490, account: ACCOUNT.card, tags: ['Monthly'], description: 'Netflix' },
    { id: 13, date: '2026-12-04', time: '17:04', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.groceries, amount: 2760, account: ACCOUNT.paypay, tags: [], description: 'Life supermarket' },
    { id: 14, date: '2026-12-03', time: '08:00', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.rent, amount: 92000, account: ACCOUNT.bank, tags: ['Fixed'], description: 'December rent' },
    { id: 15, date: '2026-12-03', time: '11:32', timeZone: 'UTC+09', type: 'expense', category: CATEGORY.transport, amount: 10200, account: ACCOUNT.paypay, tags: [], description: 'Suica top up' },
];

export function formatMoney(value: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'JPY', maximumFractionDigits: 0 }).format(value);
}

export function formatDayLabel(date: string): string {
    const value = new Date(`${date}T00:00:00`);
    return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(value);
}

export function formatWeekday(date: string): string {
    const value = new Date(`${date}T00:00:00`);
    return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(value);
}

export function groupByDay(transactions: DemoTransaction[]): Array<{ date: string; items: DemoTransaction[] }> {
    const groups = new Map<string, DemoTransaction[]>();
    for (const transaction of transactions) {
        const items = groups.get(transaction.date);
        if (items) {
            items.push(transaction);
        } else {
            groups.set(transaction.date, [transaction]);
        }
    }
    return Array.from(groups, ([date, items]) => ({ date, items })).sort((a, b) => (a.date < b.date ? 1 : -1));
}
