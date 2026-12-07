import { useAuthStore } from '@/stores/auth';

const formatterCache = new Map<string, Intl.NumberFormat>();

export function getDefaultCurrency(): string {
    return useAuthStore.getState().user?.defaultCurrency || 'USD';
}

function getFormatter(currency: string, maximumFractionDigits?: number): Intl.NumberFormat {
    const key = `${currency}:${maximumFractionDigits ?? 'auto'}`;
    let formatter = formatterCache.get(key);

    if (!formatter) {
        formatter = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency,
            maximumFractionDigits,
        });
        formatterCache.set(key, formatter);
    }

    return formatter;
}

export function formatMoney(amount: string | number, currency?: string): string {
    const numeric = typeof amount === 'number' ? amount : Number.parseFloat(amount);
    const value = Number.isFinite(numeric) ? numeric : 0;
    return getFormatter(currency ?? getDefaultCurrency()).format(value);
}

export function getCurrencySymbol(currency?: string): string {
    const parts = getFormatter(currency ?? getDefaultCurrency()).formatToParts(0);
    return parts.find((part) => part.type === 'currency')?.value ?? '';
}
