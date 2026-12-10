import { Decimal } from 'decimal.js';
import type { TransactionCategoryInfoResponse } from '@/api/types';
import { ALL_TIMEZONES, getTimezoneOffsetMinutes } from '@/lib/timezones';
import {
    TRANSACTION_TYPE_EXPENSE,
    TRANSACTION_TYPE_INCOME,
    TRANSACTION_TYPE_TRANSFER,
} from './transaction-utils';

export type TransactionType = 'expense' | 'income' | 'transfer';
export type SaveAction = 'close' | 'addNew' | 'keepCurrent';

export const TYPE_IDS: Record<TransactionType, number> = {
    expense: TRANSACTION_TYPE_EXPENSE,
    income: TRANSACTION_TYPE_INCOME,
    transfer: TRANSACTION_TYPE_TRANSFER,
};

// Category list API is keyed by CategoryType (income=1, expense=2, transfer=3),
// which differs from the transaction type IDs used in transaction payloads.
export const CATEGORY_TYPE_IDS: Record<TransactionType, number> = {
    expense: 2,
    income: 1,
    transfer: 3,
};

export function visibleChildren(category: TransactionCategoryInfoResponse): TransactionCategoryInfoResponse[] {
    const children = (category.subCategories ?? []).filter((child) => !child.hidden);
    return children.length > 0 ? children : [category];
}

export function findPrimaryCategory(
    categories: TransactionCategoryInfoResponse[],
    id: string,
): TransactionCategoryInfoResponse | undefined {
    for (const category of categories) {
        if (category.id === id) {
            return category;
        }
        if ((category.subCategories ?? []).some((child) => child.id === id)) {
            return category;
        }
    }
    return undefined;
}

export function unixSecondsFor(date: string, time: string): number {
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);

    if (!year || !month || !day || !Number.isFinite(hour) || !Number.isFinite(minute)) {
        return Math.floor(Date.now() / 1000);
    }

    return Math.floor(Date.UTC(year, month - 1, day, hour, minute, 0) / 1000);
}

export function findTimezoneByOffset(offset: number, unixSeconds: number): string {
    return ALL_TIMEZONES.find((timezone) => getTimezoneOffsetMinutes(unixSeconds, timezone.timezoneName) === offset)?.timezoneName ?? '';
}

export function geoLocationPayload(value: string): { latitude: number; longitude: number } | undefined {
    const [latitude, longitude] = value.split(',').map(Number);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return undefined;
    }
    return { latitude, longitude };
}

export function nowDateString(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function nowTimeString(): string {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function extractPictureIds(pictures: unknown[] | undefined): string[] {
    return extractPictures(pictures).map((picture) => picture.pictureId);
}

// Keeps the full picture info (id + `originalUrl` with the server-generated
// scoped token) so existing transaction pictures uploaded from the Vue
// frontend can still be displayed by the React frontend.
export function extractPictures(pictures: unknown[] | undefined): { pictureId: string; originalUrl: string }[] {
    return (pictures ?? [])
        .map((picture): { pictureId: string; originalUrl: string } | null => {
            if (typeof picture === 'string') {
                return picture ? { pictureId: picture, originalUrl: '' } : null;
            }
            if (picture && typeof picture === 'object') {
                const record = picture as { pictureId?: string; id?: string; originalUrl?: string };
                const pictureId = record.pictureId ?? record.id ?? '';
                if (pictureId) {
                    return { pictureId, originalUrl: record.originalUrl ?? '' };
                }
            }
            return null;
        })
        .filter((picture): picture is { pictureId: string; originalUrl: string } => picture !== null);
}

export function toAmountCents(value: string): number {
    try {
        return new Decimal(value || '0').times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
    } catch {
        return 0;
    }
}
