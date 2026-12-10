import { Decimal } from 'decimal.js';
import { useAuthStore } from '@/stores/auth';

const formatterCache = new Map<string, Intl.NumberFormat>();
const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/;

// Backend amounts are integer cents, stored as strings in JSON responses.
export function centsToNumber(amount: string | number): number {
    try {
        return new Decimal(amount).dividedBy(100).toNumber();
    } catch {
        return 0;
    }
}

export function countCents(amount: string | number): number {
    try {
        return new Decimal(amount).toNumber();
    } catch {
        return 0;
    }
}

export function centsToString(amount: string | number): string {
    try {
        return new Decimal(amount).dividedBy(100).toFixed(2);
    } catch {
        return '0.00';
    }
}

export function majorToCents(value: string | number): number {
    try {
        return new Decimal(value).times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
    } catch {
        return 0;
    }
}

export function sumCents(values: ReadonlyArray<string | number | null | undefined>): number {
    let total = new Decimal(0);

    for (const value of values) {
        if (value === null || value === undefined || value === '') {
            continue;
        }

        try {
            total = total.plus(new Decimal(value));
        } catch {
            // Ignore malformed backend amounts instead of poisoning the whole total.
        }
    }

    return total.toNumber();
}

export function getDefaultCurrency(): string {
    return useAuthStore.getState().user?.defaultCurrency || 'USD';
}

function normalizeCurrency(currency: string): string {
    const candidate = currency.trim().toUpperCase();

    if (CURRENCY_CODE_PATTERN.test(candidate)) {
        return candidate;
    }

    const fallback = getDefaultCurrency().trim().toUpperCase();
    return CURRENCY_CODE_PATTERN.test(fallback) ? fallback : 'USD';
}

function getFormatter(currency: string, maximumFractionDigits?: number): Intl.NumberFormat {
    const code = normalizeCurrency(currency);
    const key = `${code}:${maximumFractionDigits ?? 'auto'}`;
    let formatter = formatterCache.get(key);

    if (!formatter) {
        formatter = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: code,
            maximumFractionDigits,
        });
        formatterCache.set(key, formatter);
    }

    return formatter;
}

export function formatMoney(amount: string | number, currency?: string): string {
    return getFormatter(currency ?? getDefaultCurrency()).format(centsToNumber(amount));
}

export function getCurrencySymbol(currency?: string): string {
    const parts = getFormatter(currency ?? getDefaultCurrency()).formatToParts(0);
    return parts.find((part) => part.type === 'currency')?.value ?? '';
}
