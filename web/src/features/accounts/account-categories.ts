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
    backendCategory: number;
    name: string;
    icon: string;
    isLiability: boolean;
}

export const ACCOUNT_CATEGORIES: AccountCategoryGroup[] = [
    { id: 'cash', backendCategory: 1, name: 'Cash', icon: mdiCash, isLiability: false },
    { id: 'checking', backendCategory: 2, name: 'Checking Account', icon: mdiBank, isLiability: false },
    { id: 'savings', backendCategory: 8, name: 'Savings Account', icon: mdiPiggyBank, isLiability: false },
    { id: 'credit-card', backendCategory: 3, name: 'Credit Card', icon: mdiCreditCard, isLiability: true },
    { id: 'virtual', backendCategory: 4, name: 'Virtual Account', icon: mdiCellphone, isLiability: false },
    { id: 'debt', backendCategory: 5, name: 'Debt Account', icon: mdiAccountMultiple, isLiability: true },
    { id: 'receivables', backendCategory: 6, name: 'Receivables', icon: mdiAccountMultiple, isLiability: false },
    { id: 'cd', backendCategory: 9, name: 'Certificate of Deposit', icon: mdiFileDocument, isLiability: false },
    { id: 'investment', backendCategory: 7, name: 'Investment Account', icon: mdiChartLine, isLiability: false },
];

export function categoryIdForBackendCategory(category: number): string {
    return ACCOUNT_CATEGORIES.find((item) => item.backendCategory === category)?.id ?? 'cash';
}
