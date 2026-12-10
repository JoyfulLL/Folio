import moment from 'moment';
import type { TransactionInfoResponse } from '@/api/types';
import type { InsightsExplorerCondition, InsightsExplorerQuery } from '@/api/insights';

function asArray(value: string | string[] | number[] | undefined): Array<string | number> {
    if (value === undefined) return [];
    return Array.isArray(value) ? value : [value];
}

function fieldValue(transaction: TransactionInfoResponse, field: string): string | number | string[] | undefined {
    switch (field) {
        case 'transactionType': return transaction.type;
        case 'transactionCategory': return transaction.categoryId;
        case 'sourceAccount': return transaction.sourceAccountId;
        case 'destinationAccount': return transaction.destinationAccountId;
        case 'sourceAmount': return Number(transaction.sourceAmount);
        case 'destinationAmount': return Number(transaction.destinationAmount);
        case 'transactionTimezone': return transaction.timeZone ?? '';
        case 'transactionTimeDayOfWeek': return moment.unix(transaction.time).utcOffset(transaction.utcOffset / 60).day();
        case 'transactionTimeDayOfMonth': return moment.unix(transaction.time).utcOffset(transaction.utcOffset / 60).date();
        case 'transactionTimeMonthOfYear': return moment.unix(transaction.time).utcOffset(transaction.utcOffset / 60).month() + 1;
        case 'transactionTimeHourOfDay': return moment.unix(transaction.time).utcOffset(transaction.utcOffset / 60).hour();
        case 'geoLocation': return transaction.geoLocation ?? '';
        case 'transactionTag': return transaction.tagIds ?? [];
        case 'pictures': return transaction.pictures?.length ?? 0;
        case 'description':
        case 'descriptionCaseInsensitive':
        case 'descriptionNormalized': return transaction.comment ?? '';
        default: return undefined;
    }
}

function numbers(values: Array<string | number>): number[] {
    return values.map((value) => Number(value)).filter((value) => Number.isFinite(value));
}

function strings(values: Array<string | number>): string[] {
    return values.map((value) => String(value));
}

function geoPair(value: string): { latitude: number; longitude: number } | undefined {
    if (!value) return undefined;
    const parts = value.split(',').map((part) => Number(part.trim()));
    if (parts.length !== 2 || parts.some((part) => !Number.isFinite(part))) return undefined;
    return Math.abs(parts[0]) <= 90
        ? { latitude: parts[0], longitude: parts[1] }
        : { latitude: parts[1], longitude: parts[0] };
}

function compare(actual: string | number | string[] | undefined, condition: InsightsExplorerCondition): boolean {
    const values = asArray(condition.value);
    const operator = condition.operator;

    if (operator === 'isEmpty') return actual === undefined || actual === '' || (Array.isArray(actual) && actual.length === 0);
    if (operator === 'isNotEmpty') return !(actual === undefined || actual === '' || (Array.isArray(actual) && actual.length === 0));
    if (actual === undefined) return false;

    const actualArray = Array.isArray(actual) ? actual.map(String) : [];
    const expectedArray = strings(values);

    if (operator === 'in') return expectedArray.some((value) => String(actual) === value || actualArray.includes(value));
    if (operator === 'notIn') return !expectedArray.some((value) => String(actual) === value || actualArray.includes(value));
    if (operator === 'hasAny') return expectedArray.some((value) => actualArray.includes(value));
    if (operator === 'hasAll') return expectedArray.every((value) => actualArray.includes(value));
    if (operator === 'notHasAny') return !expectedArray.some((value) => actualArray.includes(value));
    if (operator === 'notHasAll') return !expectedArray.every((value) => actualArray.includes(value));

    const actualText = String(actual);
    const expectedText = expectedArray[0] ?? '';
    const actualNumber = Number(actual);
    const expectedNumber = numbers(values)[0];

    switch (operator) {
        case 'equals': return actualText === expectedText;
        case 'notEquals': return actualText !== expectedText;
        case 'greaterThan': return expectedNumber !== undefined && actualNumber > expectedNumber;
        case 'lessThan': return expectedNumber !== undefined && actualNumber < expectedNumber;
        case 'between': {
            const range = numbers(values);
            return range.length >= 2 && actualNumber >= range[0] && actualNumber <= range[1];
        }
        case 'notBetween': {
            const range = numbers(values);
            return range.length >= 2 && (actualNumber < range[0] || actualNumber > range[1]);
        }
        case 'contains': return actualText.includes(expectedText);
        case 'notContains': return !actualText.includes(expectedText);
        case 'startsWith': return actualText.startsWith(expectedText);
        case 'notStartsWith': return !actualText.startsWith(expectedText);
        case 'endsWith': return actualText.endsWith(expectedText);
        case 'notEndsWith': return !actualText.endsWith(expectedText);
        case 'regexMatch':
        case 'notRegexMatch': {
            let matched = false;
            try { matched = new RegExp(expectedText).test(actualText); } catch { matched = false; }
            return operator === 'regexMatch' ? matched : !matched;
        }
        case 'minuteOffsetBetween':
        case 'minuteOffsetNotBetween': {
            const range = numbers(values);
            const offset = -new Date().getTimezoneOffset();
            const inRange = range.length >= 2 && offset >= range[0] && offset <= range[1];
            return operator === 'minuteOffsetBetween' ? inRange : !inRange;
        }
        case 'latitudeBetween':
        case 'latitudeNotBetween': {
            const range = numbers(values);
            const coordinate = geoPair(String(actual));
            const inRange = !!coordinate && range.length >= 2 && coordinate.latitude >= range[0] && coordinate.latitude <= range[1];
            return operator === 'latitudeBetween' ? inRange : !inRange;
        }
        case 'longitudeBetween':
        case 'longitudeNotBetween': {
            const range = numbers(values);
            const coordinate = geoPair(String(actual));
            const inRange = !!coordinate && range.length >= 2 && coordinate.longitude >= range[0] && coordinate.longitude <= range[1];
            return operator === 'longitudeBetween' ? inRange : !inRange;
        }
        default: return false;
    }
}

export function matchesQuery(transaction: TransactionInfoResponse, query: InsightsExplorerQuery): boolean {
    if (!query.conditions.length) return true;

    let result = true;
    let hasResult = false;

    for (const item of query.conditions) {
        if (!item.condition || item.relation === ')') continue;
        const value = compare(fieldValue(transaction, item.condition.field), item.condition);
        const relation = item.relation === 'and(' ? 'and' : item.relation === 'or(' ? 'or' : item.relation;

        if (!hasResult || relation === 'first') {
            result = value;
            hasResult = true;
        } else if (relation === 'or') {
            result = result || value;
        } else {
            result = result && value;
        }
    }

    return hasResult ? result : true;
}

export function matchesAnyQuery(transaction: TransactionInfoResponse, queries: InsightsExplorerQuery[]): boolean {
    if (!queries.length) return true;
    return queries.some((query) => matchesQuery(transaction, query));
}
