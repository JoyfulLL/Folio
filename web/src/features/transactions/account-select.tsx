import { useEffect, useMemo, useState } from 'react';
import { mdiCancel, mdiChevronRight, mdiMagnify } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { ItemIcon } from '@/components/base/item-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import { formatMoney, getDefaultCurrency } from '@/shared/lib/money';
import { useExchangeRateMap } from '@/lib/account-balance-summary';
import { getAccountDisplayBalance } from '@/lib/account-display-balance';
import type { AccountInfoResponse } from '@/api/types';
import { ACCOUNT_CATEGORIES, categoryIdForBackendCategory } from '@/features/accounts/account-categories';
import {
    buildAccountPickerGroups,
    findPickerAccount,
    findPickerParentId,
    isAccountGroup,
} from './account-picker-data';

interface AccountSelectProps {
    accounts: AccountInfoResponse[];
    value: string;
    onChange: (id: string) => void;
    label?: string;
    disabled?: boolean;
    excludeAccountId?: string;
    /** Show a "None" row so the value can be cleared (used by settings). */
    allowNone?: boolean;
    noneLabel?: string;
}

export function AccountSelect({
    accounts,
    value,
    onChange,
    label = 'Account',
    disabled = false,
    excludeAccountId,
    allowNone = false,
    noneLabel = 'None',
}: AccountSelectProps) {
    const [filter, setFilter] = useState('');
    const [expandedAccountId, setExpandedAccountId] = useState(() => findPickerParentId(accounts, value));
    const rateMap = useExchangeRateMap();
    const defaultCurrency = getDefaultCurrency();
    const normalizedFilter = filter.trim().toLowerCase();
    const selectedAccount = findPickerAccount(accounts, value);
    const noneSelected = allowNone && (!value || value === '0');
    const selectedGroupId = selectedAccount ? categoryIdForBackendCategory(selectedAccount.category) : '';
    const [activeGroupId, setActiveGroupId] = useState(selectedGroupId || ACCOUNT_CATEGORIES[0]?.id || '');

    const groups = useMemo(
        () => buildAccountPickerGroups(accounts, normalizedFilter, excludeAccountId),
        [accounts, normalizedFilter, excludeAccountId],
    );

    useEffect(() => {
        if (!groups.some((group) => group.id === activeGroupId)) {
            setActiveGroupId(selectedGroupId || groups[0]?.id || '');
        }
    }, [groups, activeGroupId, selectedGroupId]);

    useEffect(() => {
        setExpandedAccountId(findPickerParentId(accounts, value));
    }, [accounts, value]);

    const activeGroup = groups.find((group) => group.id === activeGroupId) ?? groups[0] ?? null;

    return (
        <Menu
            portal
            matchTriggerWidth
            className="w-full"
            panelClassName="folio-account-picker__panel"
            trigger={({ toggle }) => (
                <button
                    type="button"
                    className="folio-select folio-select--button"
                    disabled={disabled}
                    aria-label={label}
                    onClick={() => {
                        setFilter('');
                        setActiveGroupId(selectedGroupId || groups[0]?.id || '');
                        setExpandedAccountId(findPickerParentId(accounts, value));
                        toggle();
                    }}
                >
                    {selectedAccount ? (
                        <span className="flex min-w-0 items-center gap-2">
                            <ItemIcon
                                type="account"
                                iconType={selectedAccount.iconType}
                                iconId={selectedAccount.icon}
                                color={selectedAccount.color}
                                size={20}
                            />
                            <span className="text-truncate">{selectedAccount.name}</span>
                        </span>
                    ) : allowNone ? (
                        <span className="text-truncate">{noneLabel}</span>
                    ) : (
                        <span className="text-medium-emphasis">{label}</span>
                    )}
                </button>
            )}
        >
            {(close) => (
                <div className="folio-account-picker">
                    <label className="folio-account-picker__search">
                        <MdiIcon path={mdiMagnify} size={18} />
                        <input
                            type="text"
                            placeholder="Find account"
                            value={filter}
                            onChange={(event) => setFilter(event.target.value)}
                        />
                    </label>

                    {groups.length === 0 ? (
                        <div className="folio-account-picker__empty">
                            {normalizedFilter ? 'No matching account' : 'No available account'}
                        </div>
                    ) : (
                        <div className="folio-account-picker__columns">
                            <div className="folio-account-picker__column" role="listbox" aria-label="Account categories">
                                {groups.map((group) => (
                                    <button
                                        key={group.id}
                                        type="button"
                                        className={cn(
                                            'folio-account-picker__item',
                                            group.id === activeGroup?.id && 'folio-account-picker__item--active',
                                        )}
                                        onClick={() => {
                                            setActiveGroupId(group.id);
                                            const firstEntry = group.accounts[0];
                                            if (!firstEntry) {
                                                return;
                                            }
                                            if (firstEntry.selectable) {
                                                onChange(firstEntry.account.id);
                                                setExpandedAccountId('');
                                                return;
                                            }
                                            const firstChild = firstEntry.childAccounts.find((child) => !child.hidden);
                                            setExpandedAccountId(firstEntry.account.id);
                                            if (firstChild) {
                                                onChange(firstChild.id);
                                            }
                                        }}
                                    >
                                        <MdiIcon path={group.icon} size={18} />
                                        <span className="text-truncate">{group.name}</span>
                                    </button>
                                ))}
                            </div>

                            <div className="folio-account-picker__column" role="listbox" aria-label="Accounts">
                                {allowNone && (
                                    <button
                                        type="button"
                                        className={cn(
                                            'folio-account-picker__item',
                                            noneSelected && 'folio-account-picker__item--active',
                                        )}
                                        onClick={() => {
                                            onChange('0');
                                            close();
                                        }}
                                    >
                                        <MdiIcon path={mdiCancel} size={18} />
                                        <span className="text-truncate">{noneLabel}</span>
                                        {noneSelected && <MdiIcon className="ms-auto" path={mdiChevronRight} size={14} />}
                                    </button>
                                )}
                                {activeGroup?.accounts.map((entry) => {
                                    const account = entry.account;
                                    const balance = getAccountDisplayBalance(account, rateMap, defaultCurrency);
                                    const expanded = expandedAccountId === account.id;

                                    return (
                                        <div key={account.id}>
                                            <button
                                                type="button"
                                                aria-disabled={!entry.selectable}
                                                className={cn(
                                                    'folio-account-picker__item folio-account-picker__item--account',
                                                    !entry.selectable && 'folio-account-picker__item--parent',
                                                    entry.selectable && account.id === value && 'folio-account-picker__item--active',
                                                    expanded && 'folio-account-picker__item--expanded',
                                                )}
                                                onClick={() => {
                                                    if (!entry.selectable) {
                                                        setExpandedAccountId(expanded ? '' : account.id);
                                                        return;
                                                    }
                                                    onChange(account.id);
                                                    close();
                                                }}
                                            >
                                                <ItemIcon
                                                    type="account"
                                                    iconType={account.iconType}
                                                    iconId={account.icon}
                                                    color={account.color}
                                                    size={18}
                                                />
                                                <span className="flex min-w-0 flex-1 flex-col items-start">
                                                    <span className="w-full text-truncate">{account.name}</span>
                                                    <small className="folio-account-picker__balance">
                                                        {formatMoney(balance?.amountCents ?? 0, balance?.currency ?? account.currency)}
                                                    </small>
                                                </span>
                                                {isAccountGroup(account) && (
                                                    <MdiIcon
                                                        className={cn('ms-auto', expanded && 'folio-account-picker__chevron--expanded')}
                                                        path={mdiChevronRight}
                                                        size={14}
                                                    />
                                                )}
                                                {entry.selectable && account.id === value && (
                                                    <MdiIcon className="ms-auto" path={mdiChevronRight} size={14} />
                                                )}
                                            </button>
                                            {expanded && entry.childAccounts.map((child) => {
                                                const childBalance = getAccountDisplayBalance(child, rateMap, defaultCurrency);

                                                return (
                                                    <button
                                                        key={child.id}
                                                        type="button"
                                                        className={cn(
                                                            'folio-account-picker__item folio-account-picker__item--subaccount',
                                                            child.id === value && 'folio-account-picker__item--active',
                                                        )}
                                                        onClick={() => {
                                                            onChange(child.id);
                                                            close();
                                                        }}
                                                    >
                                                        <ItemIcon
                                                            type="account"
                                                            iconType={child.iconType}
                                                            iconId={child.icon}
                                                            color={child.color}
                                                            size={16}
                                                        />
                                                        <span className="flex min-w-0 flex-1 flex-col items-start">
                                                            <span className="w-full text-truncate">{child.name}</span>
                                                            <small className="folio-account-picker__balance">
                                                                {formatMoney(childBalance?.amountCents ?? 0, childBalance?.currency ?? child.currency)}
                                                            </small>
                                                        </span>
                                                        {child.id === value && <MdiIcon className="ms-auto" path={mdiChevronRight} size={14} />}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    );
                                })}
                                {!activeGroup?.accounts.length && (
                                    <div className="folio-account-picker__empty">No available account</div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </Menu>
    );
}
