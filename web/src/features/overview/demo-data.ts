import {
    mdiBankOutline,
    mdiCreditCardOutline,
    mdiHomeOutline,
    mdiPiggyBankOutline,
    mdiSilverwareForkKnife,
    mdiTrainCar,
} from '@mdi/js';

const moneyFormatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'JPY',
    maximumFractionDigits: 0,
});

export function formatMoney(value: number): string {
    return moneyFormatter.format(value);
}

const today = new Date();

export function formatDay(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${date.getFullYear()}-${month}-${day}`;
}

export const CURRENT_MONTH_LABEL = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
}).format(today);

export const MONTHLY_OVERVIEW = {
    monthLabel: CURRENT_MONTH_LABEL,
    expense: 2014624,
    income: 4951146,
};

export const ASSET_SUMMARY_ACCOUNT_COUNT = 7;

export type AssetTone = 'neutral' | 'teal' | 'primary';

export interface AssetSummaryItem {
    title: string;
    value: number;
    icon: string;
    tone: AssetTone;
}

export const ASSET_SUMMARY_ITEMS: AssetSummaryItem[] = [
    { title: 'Total assets', value: 2165532, icon: mdiBankOutline, tone: 'neutral' },
    { title: 'Total liabilities', value: 212843, icon: mdiCreditCardOutline, tone: 'teal' },
    { title: 'Net assets', value: 1952689, icon: mdiPiggyBankOutline, tone: 'primary' },
];

export interface RankingItem {
    name: string;
    amount: number;
    percent: number;
    color: string;
    icon: string;
}

export const EXPENSE_RANKING_ITEMS: RankingItem[] = [
    { name: 'Rent', amount: 92908, percent: 48.4, color: '#e07a3f', icon: mdiHomeOutline },
    { name: 'Food', amount: 54311, percent: 28.29, color: '#d9a036', icon: mdiSilverwareForkKnife },
    { name: 'Transport', amount: 35020, percent: 18.24, color: '#4f8fbf', icon: mdiTrainCar },
];

export type PeriodKind = 'today' | 'week' | 'month' | 'year';

export interface PeriodSummary {
    income: number;
    expense: number;
}

export const PERIOD_SUMMARIES: Record<PeriodKind, PeriodSummary> = {
    today: { income: 1050000, expense: 110671 },
    week: { income: 3180000, expense: 1151892 },
    month: { income: 4951146, expense: 2014624 },
    year: { income: 4951146, expense: 2014624 },
};

function startOfWeek(date: Date): Date {
    const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const offset = (result.getDay() + 6) % 7;
    result.setDate(result.getDate() - offset);

    return result;
}

export function getPeriodFooter(kind: PeriodKind): string {
    if (kind === 'today') {
        return formatDay(today);
    }

    if (kind === 'week') {
        const start = startOfWeek(today);
        const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);

        return `${formatDay(start)} ~ ${formatDay(end)}`;
    }

    if (kind === 'month') {
        const start = new Date(today.getFullYear(), today.getMonth(), 1);
        const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);

        return `${formatDay(start)} ~ ${formatDay(end)}`;
    }

    return `${today.getFullYear()}-01-01 ~ ${today.getFullYear()}-12-31`;
}

export interface TrendPoint {
    month: string;
    amount: number;
}

const EXPENSE_TREND_AMOUNTS = [
    1864000, 1728000, 1926000, 1685000, 2014000, 1876000,
    2138000, 1942000, 1765000, 2048000, 1893000, 2014624,
];

const EXPENSE_TREND_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const EXPENSE_TREND: TrendPoint[] = EXPENSE_TREND_AMOUNTS.map((amount, index) => ({
    month: EXPENSE_TREND_MONTHS[index] ?? '',
    amount,
}));

export interface HeatmapPoint {
    date: string;
    value: number;
}

function pseudoRandom(seed: number): number {
    const x = Math.sin(seed * 12.9898) * 43758.5453;

    return x - Math.floor(x);
}

export function buildHeatmapData(months: number): HeatmapPoint[] {
    const points: HeatmapPoint[] = [];
    const start = new Date(today.getFullYear(), today.getMonth() - (months - 1), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
        const seed = Math.floor(cursor.getTime() / 86400000);
        const ratio = pseudoRandom(seed);

        points.push({
            date: formatDay(cursor),
            value: ratio < 0.32 ? 0 : Math.round(ratio * 46000),
        });
    }

    return points;
}

export interface DailyAmount {
    income: number;
    expense: number;
}

export function buildCalendarDailyAmounts(): Record<number, DailyAmount> {
    const amounts: Record<number, DailyAmount> = {};
    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const lastDay = Math.min(today.getDate(), daysInMonth);

    for (let day = 1; day <= lastDay; day++) {
        const ratio = pseudoRandom(today.getFullYear() * 1000 + today.getMonth() * 40 + day);

        if (ratio < 0.25) {
            continue;
        }

        amounts[day] = {
            income: ratio > 0.82 ? Math.round(ratio * 320000) : 0,
            expense: Math.round(ratio * 90000),
        };
    }

    return amounts;
}

export const TODAY = today;
