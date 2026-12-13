import { useMemo } from 'react';
import { Link } from 'react-router';
import { mdiCreditCardOutline } from '@mdi/js';
import { ItemIcon } from '@/components/base/item-icon';
import { formatMoney, getDefaultCurrency } from '@/shared/lib/money';
import { convertCentsToCurrency, useExchangeRateMap } from '@/lib/account-balance-summary';
import { getAccountDisplayBalance } from '@/lib/account-display-balance';
import { useAccountList } from '../overview-data';
import { WidgetCard } from './widget-card';

interface AccountBalanceListWidgetProps {
    title?: string;
    settings: Record<string, unknown>;
}

function asStringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function AccountBalanceListWidget({ title, settings }: AccountBalanceListWidgetProps) {
    const { data: accounts, loading, error } = useAccountList();
    const rateMap = useExchangeRateMap();
    const defaultCurrency = getDefaultCurrency();
    const accountIds = asStringArray(settings['accountIds']);
    const itemCount = typeof settings['itemCount'] === 'number' ? settings['itemCount'] : 4;
    const sortBy = typeof settings['sortBy'] === 'string' ? settings['sortBy'] : 'displayOrder';
    const alwaysShowAmount = settings['alwaysShowAmount'] === true;

    const items = useMemo(() => {
        let list = (accounts ?? [])
            .filter((account) => !account.hidden && (!accountIds.length || accountIds.includes(account.id)))
            .map((account) => {
                const balance = getAccountDisplayBalance(account, rateMap, defaultCurrency);
                const sortValue = balance
                    ? convertCentsToCurrency(balance.amountCents, balance.currency, defaultCurrency, rateMap) ?? 0
                    : 0;

                return { account, balance, sortValue };
            });

        if (sortBy === 'balance') {
            list = [...list].sort((first, second) => second.sortValue - first.sortValue);
        } else {
            list = [...list].sort((first, second) => first.account.displayOrder - second.account.displayOrder);
        }

        return list.slice(0, itemCount);
    }, [accounts, accountIds, itemCount, sortBy, rateMap, defaultCurrency]);

    return (
        <WidgetCard
            title={title || 'Account Balance List'}
            icon={mdiCreditCardOutline}
            className="overview-widget--list overview-widget--accounts"
            bodyClassName="overview-widget__list-body"
        >
            {!loading && !!error && items.length === 0 ? (
                <div className="overview-widget__empty"><span>{error}</span></div>
            ) : items.length === 0 ? (
                <div className="overview-widget__empty"><span>{loading ? 'Loading…' : 'No data'}</span></div>
            ) : (
                <div className="overview-list">
                    {items.map(({ account, balance }) => (
                        <Link
                            key={account.id}
                            to={`/transaction/list?accountIds=${account.id}&dateType=0`}
                            className="overview-list__row"
                        >
                            <ItemIcon type="account" iconType={account.iconType} iconId={account.icon} color={account.color} size={24} />
                            <span className="overview-list__title">{account.name}</span>
                            {(alwaysShowAmount || account.balance !== '') && (
                                <span className="overview-widget__list-amount overview-widget__amount">
                                    {formatMoney(balance?.amountCents ?? 0, balance?.currency ?? account.currency)}
                                </span>
                            )}
                        </Link>
                    ))}
                </div>
            )}
        </WidgetCard>
    );
}
