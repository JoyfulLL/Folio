import {
    mdiAccountMultiple,
    mdiBank,
    mdiCash,
    mdiCellphone,
    mdiChartLine,
    mdiCreditCard,
    mdiFileDocument,
    mdiPiggyBank,
} from '@mdi/js';

export interface AccountCategoryGroup {
    id: string;
    name: string;
    icon: string;
    isLiability: boolean;
}

export interface DemoAccount {
    id: string;
    name: string;
    categoryId: string;
    balance: number;
    currency: string;
    color: string;
    comment?: string;
    availableCredit?: number;
    repaid?: boolean;
}

export const ACCOUNT_CATEGORIES: AccountCategoryGroup[] = [
    { id: 'cash', name: 'Cash', icon: mdiCash, isLiability: false },
    { id: 'checking', name: 'Checking Account', icon: mdiBank, isLiability: false },
    { id: 'savings', name: 'Savings Account', icon: mdiPiggyBank, isLiability: false },
    { id: 'credit-card', name: 'Credit Card', icon: mdiCreditCard, isLiability: true },
    { id: 'virtual', name: 'Virtual Account', icon: mdiCellphone, isLiability: false },
    { id: 'debt', name: 'Debt Account', icon: mdiAccountMultiple, isLiability: true },
    { id: 'receivables', name: 'Receivables', icon: mdiAccountMultiple, isLiability: false },
    { id: 'cd', name: 'Certificate of Deposit', icon: mdiFileDocument, isLiability: false },
    { id: 'investment', name: 'Investment Account', icon: mdiChartLine, isLiability: false },
];

export const DEMO_ACCOUNTS: DemoAccount[] = [
    { id: 'cash-wallet', name: 'Cash Wallet', categoryId: 'cash', balance: 66800, currency: 'JPY', color: '#d9a036', comment: 'Daily pocket money' },
    { id: 'bank-tokyo', name: 'Bank of Tokyo', categoryId: 'checking', balance: 2165532, currency: 'JPY', color: '#4f8fbf', comment: 'Main salary account' },
    { id: 'emergency', name: 'Emergency Fund', categoryId: 'savings', balance: 800000, currency: 'JPY', color: '#3ba191' },
    { id: 'smbc-card', name: 'SMBC Card', categoryId: 'credit-card', balance: -128000, currency: 'JPY', color: '#c46b8e', availableCredit: 372000 },
    { id: 'paypay', name: 'PayPay', categoryId: 'virtual', balance: 152000, currency: 'JPY', color: '#b3652c' },
    { id: 'student-loan', name: 'Student Loan', categoryId: 'debt', balance: -320000, currency: 'JPY', color: '#8a7cc4' },
    { id: 'friend-loan', name: 'Lend to Friend', categoryId: 'receivables', balance: 30000, currency: 'JPY', color: '#e07a3f' },
    { id: 'time-deposit', name: '1-Year Deposit', categoryId: 'cd', balance: 500000, currency: 'JPY', color: '#5f9ea0' },
    { id: 'nisa', name: 'NISA Portfolio', categoryId: 'investment', balance: 620000, currency: 'JPY', color: '#7c8bd1' },
];

export function categoryBalance(categoryId: string): number {
    return DEMO_ACCOUNTS.filter((account) => account.categoryId === categoryId).reduce((sum, account) => sum + account.balance, 0);
}

const ASSETS = DEMO_ACCOUNTS.filter((account) => account.balance > 0).reduce((sum, account) => sum + account.balance, 0);
const LIABILITIES = DEMO_ACCOUNTS.filter((account) => account.balance < 0).reduce((sum, account) => sum + Math.abs(account.balance), 0);

export const TOTAL_ASSETS = ASSETS;
export const TOTAL_LIABILITIES = LIABILITIES;
export const NET_ASSETS = ASSETS - LIABILITIES;

export function formatMoney(value: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'JPY', maximumFractionDigits: 0 }).format(value);
}
