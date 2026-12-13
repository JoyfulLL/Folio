import { Decimal } from 'decimal.js';

import type { AccountInfoResponse } from '@/api/types';
import { ACCOUNT_CURRENCY_NOT_SET_VALUE } from '@/consts/currency';
import { convertCentsToCurrency } from '@/lib/account-balance-summary';

const MULTI_SUB_ACCOUNTS = 2;
const CREDIT_CARD_CATEGORY = 3;

export interface AccountDisplayBalance {
    /** Liability balances are normalized to a positive displayed debt. */
    readonly amountCents: number;
    readonly currency: string;
    /** True when at least one sub-account could not be converted. */
    readonly isIncomplete: boolean;
}

export interface AccountDisplayBalanceOptions {
    readonly selectedSubAccountId?: string;
    readonly showHiddenSubAccounts?: boolean;
}

function parseAmount(value: string | number | null | undefined): number {
    try {
        return new Decimal(value ?? 0).toNumber();
    } catch {
        return 0;
    }
}

function isCurrencySet(currency: string | undefined): boolean {
    return !!currency && currency !== ACCOUNT_CURRENCY_NOT_SET_VALUE;
}

function normalizeSign(account: AccountInfoResponse, amountCents: number): number {
    return account.isLiability ? -amountCents : amountCents;
}

function buildPoolLimits(account: AccountInfoResponse, subAccounts: readonly AccountInfoResponse[]): Map<string, number> {
    const limits = new Map<string, number>();
    const parentLimit = parseAmount(account.creditCardLimit);
    const parentCurrency = account.currency;

    if (isCurrencySet(parentCurrency) && parentLimit > 0) {
        limits.set(parentCurrency, parentLimit);
    }

    for (const subAccount of subAccounts) {
        const limit = parseAmount(subAccount.creditCardCurrencyLimit);

        if (isCurrencySet(subAccount.currency) && limit > 0 && !limits.has(subAccount.currency)) {
            limits.set(subAccount.currency, limit);
        }
    }

    return limits;
}

function getPoolRate(
    limits: Map<string, number>,
    fromCurrency: string,
    toCurrency: string,
    rateMap: Map<string, number>,
): number | null {
    if (fromCurrency === toCurrency) {
        return 1;
    }

    const fromLimit = limits.get(fromCurrency);
    const toLimit = limits.get(toCurrency);

    if (fromLimit && toLimit && fromLimit > 0) {
        return new Decimal(toLimit).dividedBy(fromLimit).toNumber();
    }

    const fromRate = rateMap.get(fromCurrency);
    const toRate = rateMap.get(toCurrency);

    if (!fromRate || !toRate) {
        return null;
    }

    return new Decimal(toRate).dividedBy(fromRate).toNumber();
}

// Mirrors the Vue app's getAccountSubAccountBalance: a multi-sub-account parent has no
// balance of its own, so "All" is the converted sum of its visible sub-accounts. Shared-limit
// credit-card pools use the bank-stated limits as their conversion rates.
export function getAccountDisplayBalance(
    account: AccountInfoResponse,
    rateMap: Map<string, number>,
    defaultCurrency: string,
    options: AccountDisplayBalanceOptions = {},
): AccountDisplayBalance | null {
    if (account.type !== MULTI_SUB_ACCOUNTS) {
        return {
            amountCents: normalizeSign(account, parseAmount(account.balance)),
            currency: account.currency || defaultCurrency,
            isIncomplete: false,
        };
    }

    const subAccounts = account.subAccounts ?? [];

    if (options.selectedSubAccountId) {
        const selectedSubAccount = subAccounts.find((subAccount) => subAccount.id === options.selectedSubAccountId);

        if (!selectedSubAccount) {
            return null;
        }

        return {
            amountCents: normalizeSign(selectedSubAccount, parseAmount(selectedSubAccount.balance)),
            currency: selectedSubAccount.currency || defaultCurrency,
            isIncomplete: false,
        };
    }

    const isCreditCardPool = account.category === CREDIT_CARD_CATEGORY;
    // Hidden cards still occupy a shared credit limit, so they are counted in a pool.
    const visibleSubAccounts = subAccounts.filter(
        (subAccount) => isCreditCardPool || options.showHiddenSubAccounts || !subAccount.hidden,
    );
    const parentCurrency = account.currency;
    let resultCurrency = defaultCurrency;

    if (isCreditCardPool && isCurrencySet(parentCurrency)) {
        resultCurrency = parentCurrency;
    } else if (visibleSubAccounts.length > 0) {
        const currencies = Array.from(
            new Set(visibleSubAccounts.filter((subAccount) => isCurrencySet(subAccount.currency)).map((subAccount) => subAccount.currency)),
        );

        if (currencies.length === 1) {
            resultCurrency = currencies[0];
        }
    }

    if (visibleSubAccounts.length === 0) {
        return { amountCents: 0, currency: resultCurrency, isIncomplete: false };
    }

    const poolLimits = isCreditCardPool ? buildPoolLimits(account, visibleSubAccounts) : new Map<string, number>();
    let total = new Decimal(0);
    let isIncomplete = false;

    for (const subAccount of visibleSubAccounts) {
        const amount = normalizeSign(subAccount, parseAmount(subAccount.balance));
        let converted: number | null;

        if (subAccount.currency === resultCurrency) {
            converted = amount;
        } else if (isCreditCardPool) {
            const rate = getPoolRate(poolLimits, subAccount.currency, resultCurrency, rateMap);
            converted = rate === null ? null : new Decimal(amount).times(rate).toNumber();
        } else {
            converted = convertCentsToCurrency(amount, subAccount.currency, resultCurrency, rateMap);
        }

        if (converted === null) {
            isIncomplete = true;
            continue;
        }

        total = total.plus(converted);
    }

    return {
        amountCents: total.toNumber(),
        currency: resultCurrency,
        isIncomplete,
    };
}

export interface AccountDisplayBalanceTotal {
    amountCents: number;
    currency: string;
    isIncomplete: boolean;
}

// Top-level category totals are displayed in the default currency, so every account
// balance (including expanded groups) has to be converted before it is summed.
export function sumAccountDisplayBalances(
    accounts: readonly AccountInfoResponse[],
    rateMap: Map<string, number>,
    defaultCurrency: string,
    options: AccountDisplayBalanceOptions = {},
): AccountDisplayBalanceTotal {
    let total = new Decimal(0);
    let isIncomplete = false;

    for (const account of accounts) {
        if (account.hidden) {
            continue;
        }

        const displayBalance = getAccountDisplayBalance(account, rateMap, defaultCurrency, options);

        if (!displayBalance) {
            continue;
        }

        const converted = convertCentsToCurrency(displayBalance.amountCents, displayBalance.currency, defaultCurrency, rateMap);

        if (converted === null) {
            isIncomplete = true;
            continue;
        }

        total = total.plus(converted);
        isIncomplete = isIncomplete || displayBalance.isIncomplete;
    }

    return {
        amountCents: total.toNumber(),
        currency: defaultCurrency,
        isIncomplete,
    };
}
