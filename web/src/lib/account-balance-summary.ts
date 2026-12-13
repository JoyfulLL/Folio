import { useEffect, useState } from 'react';
import { Decimal } from 'decimal.js';

import type { AccountInfoResponse } from '@/api/types';
import type { LatestExchangeRate } from '@/api/exchangeRates';
import { getLatestExchangeRates } from '@/api/exchangeRates';

const MULTI_SUB_ACCOUNTS = 2;

export interface AccountSummaryTotals {
    accountCount: number;
    totalAssets: number;
    totalLiabilities: number;
    netAssets: number;
}

export function buildExchangeRateMap(exchangeRates: readonly LatestExchangeRate[] | null | undefined): Map<string, number> {
    const rateMap = new Map<string, number>();

    for (const exchangeRate of exchangeRates ?? []) {
        const rate = Number.parseFloat(exchangeRate.rate);

        if (Number.isFinite(rate) && rate > 0) {
            rateMap.set(exchangeRate.currency, rate);
        }
    }

    return rateMap;
}

// Mirrors getExchangedAmountByRate in the Vue app: `rate` is the currency amount per base
// unit, so converting is amount * (toRate / fromRate). Backend amounts are integer cents,
// so the result is truncated back to cents like the original app does.
export function convertCentsToCurrency(
    amountCents: number,
    fromCurrency: string,
    toCurrency: string,
    rateMap: Map<string, number>
): number | null {
    if (amountCents === 0) {
        return 0;
    }

    if (fromCurrency === toCurrency) {
        return amountCents;
    }

    const fromRate = rateMap.get(fromCurrency);
    const toRate = rateMap.get(toCurrency);

    if (!fromRate || !toRate) {
        return null;
    }

    return new Decimal(amountCents).times(toRate).dividedBy(fromRate).trunc().toNumber();
}

function countCents(amount: string | number): number {
    try {
        return new Decimal(amount).toNumber();
    } catch {
        return 0;
    }
}

// Mirrors the Vue app's getAllFilteredAccountsBalance + getNetAssets/getTotalAssets/
// getTotalLiabilities. Every balance is converted to the default currency before it is
// added, hidden accounts and hidden sub-accounts are ignored, and multi sub-account
// parents are expanded into their sub-accounts instead of using the parent balance.
export function calculateAccountSummaryTotals(
    accounts: readonly AccountInfoResponse[],
    rateMap: Map<string, number>,
    defaultCurrency: string,
    excludedAccountIds: ReadonlySet<string>
): AccountSummaryTotals {
    let totalAssets = 0;
    let totalLiabilities = 0;
    let netAssets = 0;

    const addBalance = (account: AccountInfoResponse): void => {
        const balance = convertCentsToCurrency(countCents(account.balance), account.currency, defaultCurrency, rateMap);

        if (balance === null) {
            return;
        }

        netAssets += balance;

        if (account.isAsset) {
            totalAssets += balance;
        }

        if (account.isLiability) {
            totalLiabilities -= balance;
        }
    };

    for (const account of accounts) {
        if (account.hidden) {
            continue;
        }

        if (account.type === MULTI_SUB_ACCOUNTS && account.subAccounts) {
            for (const subAccount of account.subAccounts) {
                if (subAccount.hidden || excludedAccountIds.has(subAccount.id)) {
                    continue;
                }

                addBalance(subAccount);
            }
        } else if (!excludedAccountIds.has(account.id)) {
            addBalance(account);
        }
    }

    return {
        accountCount: accounts.length,
        totalAssets,
        totalLiabilities,
        netAssets,
    };
}

export function useExchangeRateMap(): Map<string, number> {
    const [rateMap, setRateMap] = useState<Map<string, number>>(() => new Map());

    useEffect(() => {
        let cancelled = false;

        getLatestExchangeRates()
            .then((response) => {
                if (!cancelled) {
                    setRateMap(buildExchangeRateMap(response.exchangeRates));
                }
            })
            .catch(() => {
                // Without rates the totals fall back to same-currency balances only.
            });

        return () => {
            cancelled = true;
        };
    }, []);

    return rateMap;
}
