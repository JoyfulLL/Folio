import {
    mdiBankOutline,
    mdiCartOutline,
    mdiCashMultiple,
    mdiChartLine,
    mdiCreditCardOutline,
    mdiFlashOutline,
    mdiHomeCity,
    mdiMovieOpenOutline,
    mdiShoppingOutline,
    mdiSilverwareForkKnife,
    mdiTrainCar,
    mdiWalletOutline,
} from '@mdi/js';

export type AnalysisType = 'categorical' | 'trend' | 'asset';

export interface CategoricalItem {
    id: string;
    name: string;
    value: number;
    percent: number;
    color: string;
    icon: string;
}

export interface ChartDataTypeOption {
    id: string;
    name: string;
    analysisType: AnalysisType;
    kind: 'income' | 'expense' | 'net' | 'overview';
}

export const ANALYSIS_TYPES: Array<{ value: AnalysisType; label: string }> = [
    { value: 'categorical', label: 'Categorical Analysis' },
    { value: 'trend', label: 'Trend Analysis' },
    { value: 'asset', label: 'Asset Trends' },
];

export const CATEGORICAL_CHART_TYPES = [
    { value: 'pie', label: 'Pie Chart' },
    { value: 'bar', label: 'Bar Chart' },
    { value: 'radar', label: 'Radar Chart' },
];

export const TREND_CHART_TYPES = [
    { value: 'area', label: 'Area Chart' },
    { value: 'column', label: 'Column Chart' },
    { value: 'bubble', label: 'Bubble Chart' },
];

export const ASSET_CHART_TYPES = [
    { value: 'area', label: 'Area Chart' },
    { value: 'smooth-area', label: 'Smooth Area Chart' },
    { value: 'column', label: 'Column Chart' },
    { value: 'boxplot', label: 'Boxplot Chart' },
    { value: 'candlestick', label: 'Candlestick Chart' },
];

export const SORT_OPTIONS = [
    { value: 'amount', label: 'Amount' },
    { value: 'display-order', label: 'Display Order' },
    { value: 'name', label: 'Name' },
];

export const DATE_RANGES = [
    'This month',
    'Last month',
    'This year',
    'Last year',
    'Recent 12 months',
    'All',
];

export const DATA_TYPES: ChartDataTypeOption[] = [
    { id: 'overview', name: 'Overview', analysisType: 'categorical', kind: 'overview' },
    { id: 'outflows-by-account', name: 'Outflows By Account', analysisType: 'categorical', kind: 'expense' },
    { id: 'expense-by-account', name: 'Expense By Account', analysisType: 'categorical', kind: 'expense' },
    { id: 'expense-by-primary-category', name: 'Expense By Primary Category', analysisType: 'categorical', kind: 'expense' },
    { id: 'expense-by-secondary-category', name: 'Expense By Secondary Category', analysisType: 'categorical', kind: 'expense' },
    { id: 'inflows-by-account', name: 'Inflows By Account', analysisType: 'categorical', kind: 'income' },
    { id: 'income-by-account', name: 'Income By Account', analysisType: 'categorical', kind: 'income' },
    { id: 'income-by-primary-category', name: 'Income By Primary Category', analysisType: 'categorical', kind: 'income' },
    { id: 'income-by-secondary-category', name: 'Income By Secondary Category', analysisType: 'categorical', kind: 'income' },
    { id: 'account-total-assets', name: 'Account Total Assets', analysisType: 'categorical', kind: 'net' },
    { id: 'account-total-liabilities', name: 'Account Total Liabilities', analysisType: 'categorical', kind: 'net' },
    { id: 'total-assets-by-currency', name: 'Total Assets By Currency', analysisType: 'categorical', kind: 'net' },
    { id: 'total-liabilities-by-currency', name: 'Total Liabilities By Currency', analysisType: 'categorical', kind: 'net' },
    { id: 'trend-outflows-by-account', name: 'Outflows By Account', analysisType: 'trend', kind: 'expense' },
    { id: 'trend-expense-by-account', name: 'Expense By Account', analysisType: 'trend', kind: 'expense' },
    { id: 'trend-expense-by-primary-category', name: 'Expense By Primary Category', analysisType: 'trend', kind: 'expense' },
    { id: 'trend-expense-by-secondary-category', name: 'Expense By Secondary Category', analysisType: 'trend', kind: 'expense' },
    { id: 'trend-inflows-by-account', name: 'Inflows By Account', analysisType: 'trend', kind: 'income' },
    { id: 'trend-income-by-account', name: 'Income By Account', analysisType: 'trend', kind: 'income' },
    { id: 'trend-income-by-primary-category', name: 'Income By Primary Category', analysisType: 'trend', kind: 'income' },
    { id: 'trend-income-by-secondary-category', name: 'Income By Secondary Category', analysisType: 'trend', kind: 'income' },
    { id: 'total-outflows', name: 'Total Outflows', analysisType: 'trend', kind: 'expense' },
    { id: 'total-expense', name: 'Total Expense', analysisType: 'trend', kind: 'expense' },
    { id: 'total-inflows', name: 'Total Inflows', analysisType: 'trend', kind: 'income' },
    { id: 'total-income', name: 'Total Income', analysisType: 'trend', kind: 'income' },
    { id: 'net-cash-flow', name: 'Net Cash Flow', analysisType: 'trend', kind: 'net' },
    { id: 'net-income', name: 'Net Income', analysisType: 'trend', kind: 'net' },
    { id: 'account-total-assets-trend', name: 'Account Total Assets', analysisType: 'asset', kind: 'net' },
    { id: 'account-total-liabilities-trend', name: 'Account Total Liabilities', analysisType: 'asset', kind: 'net' },
    { id: 'net-worth', name: 'Net Worth', analysisType: 'asset', kind: 'net' },
];

export const EXPENSE_TOTAL = 2014624;
export const INCOME_TOTAL = 4951146;

function withPercent(items: Array<Omit<CategoricalItem, 'percent'>>): CategoricalItem[] {
    const total = items.reduce((sum, item) => sum + item.value, 0) || 1;
    return items.map((item) => ({ ...item, percent: (item.value / total) * 100 }));
}

export const EXPENSE_CATEGORIES = withPercent([
    { id: 'shopping', name: 'Shopping', value: 420000, color: '#b3652c', icon: mdiShoppingOutline },
    { id: 'groceries', name: 'Groceries', value: 340000, color: '#4f8fbf', icon: mdiCartOutline },
    { id: 'dining', name: 'Dining', value: 280000, color: '#d9a036', icon: mdiSilverwareForkKnife },
    { id: 'entertainment', name: 'Entertainment', value: 220000, color: '#8a7cc4', icon: mdiMovieOpenOutline },
    { id: 'rent', name: 'Rent', value: 180000, color: '#e07a3f', icon: mdiHomeCity },
    { id: 'utilities', name: 'Utilities', value: 150000, color: '#c46b8e', icon: mdiFlashOutline },
    { id: 'transport', name: 'Transport', value: 120000, color: '#7c8bd1', icon: mdiTrainCar },
    { id: 'others', name: 'Others', value: 304624, color: '#9a8f82', icon: mdiChartLine },
]);

export const INCOME_CATEGORIES = withPercent([
    { id: 'salary', name: 'Salary', value: 3850000, color: '#3ba191', icon: mdiCashMultiple },
    { id: 'bonus', name: 'Bonus', value: 700000, color: '#5f9ea0', icon: mdiBankOutline },
    { id: 'investments', name: 'Investments', value: 401146, color: '#7c8bd1', icon: mdiChartLine },
]);

export const ACCOUNT_BREAKDOWN = withPercent([
    { id: 'bank', name: 'Bank of Tokyo', value: 2165532, color: '#3ba191', icon: mdiBankOutline },
    { id: 'paypay', name: 'PayPay', value: 152000, color: '#4f8fbf', icon: mdiWalletOutline },
    { id: 'cash', name: 'Cash Wallet', value: 66800, color: '#d9a036', icon: mdiWalletOutline },
    { id: 'card', name: 'SMBC Card', value: 128000, color: '#c46b8e', icon: mdiCreditCardOutline },
]);

export const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const INCOME_SERIES = [3210000, 3380000, 3520000, 3405000, 3720000, 3610000, 3850000, 3980000, 4102000, 4210000, 4620000, 4951146];
export const EXPENSE_SERIES = [1420000, 1510000, 1380000, 1620000, 1710000, 1580000, 1650000, 1720000, 1810000, 1900000, 1960000, 2014624];
export const NET_WORTH_SERIES = [1280000, 1340000, 1410000, 1455000, 1520000, 1580000, 1630000, 1700000, 1760000, 1830000, 1960000, 2165532];

export function getCategoricalItems(dataType: ChartDataTypeOption): CategoricalItem[] {
    if (dataType.kind === 'income') {
        return INCOME_CATEGORIES;
    }
    if (dataType.kind === 'net') {
        return ACCOUNT_BREAKDOWN;
    }
    return EXPENSE_CATEGORIES;
}

export function getTotalFor(dataType: ChartDataTypeOption): number {
    if (dataType.kind === 'income') {
        return INCOME_TOTAL;
    }
    if (dataType.kind === 'net') {
        return ACCOUNT_BREAKDOWN.reduce((sum, item) => sum + item.value, 0);
    }
    return EXPENSE_TOTAL;
}

export function formatMoney(value: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'JPY', maximumFractionDigits: 0 }).format(value);
}
