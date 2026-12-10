import { useEffect, useMemo, useState } from 'react';
import { mdiCancel, mdiChevronRight, mdiMagnify } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { ItemIcon } from '@/components/base/item-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import { formatMoney } from '@/shared/lib/money';
import type { AccountInfoResponse } from '@/api/types';
import { ACCOUNT_CATEGORIES, categoryIdForBackendCategory } from '@/features/accounts/account-categories';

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

interface AccountGroup {
    id: string;
    name: string;
    icon: string;
    isLiability: boolean;
    accounts: AccountInfoResponse[];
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
    const normalizedFilter = filter.trim().toLowerCase();
    const selectedAccount = accounts.find((account) => account.id === value);
    const noneSelected = allowNone && (!value || value === '0');
    const selectedGroupId = selectedAccount ? categoryIdForBackendCategory(selectedAccount.category) : '';
    const [activeGroupId, setActiveGroupId] = useState(selectedGroupId || ACCOUNT_CATEGORIES[0]?.id || '');

    const groups = useMemo<AccountGroup[]>(() => {
        const usable = accounts.filter((account) => account.id !== excludeAccountId);

        return ACCOUNT_CATEGORIES
            .map((category) => ({
                id: category.id,
                name: category.name,
                icon: category.icon,
                isLiability: category.isLiability,
                accounts: usable
                    .filter((account) => categoryIdForBackendCategory(account.category) === category.id)
                    .filter((account) => (
                        !normalizedFilter
                        || account.name.toLowerCase().includes(normalizedFilter)
                        || category.name.toLowerCase().includes(normalizedFilter)
                    )),
            }))
            .filter((group) => group.accounts.length > 0);
    }, [accounts, excludeAccountId, normalizedFilter]);

    useEffect(() => {
        if (!groups.some((group) => group.id === activeGroupId)) {
            setActiveGroupId(selectedGroupId || groups[0]?.id || '');
        }
    }, [groups, activeGroupId, selectedGroupId]);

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
                                            const first = group.accounts[0];
                                            if (first) {
                                                onChange(first.id);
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
                                {activeGroup?.accounts.map((account) => (
                                    <button
                                        key={account.id}
                                        type="button"
                                        className={cn(
                                            'folio-account-picker__item folio-account-picker__item--account',
                                            account.id === value && 'folio-account-picker__item--active',
                                        )}
                                        onClick={() => {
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
                                                {formatMoney(account.balance, account.currency)}
                                            </small>
                                        </span>
                                        {account.id === value && <MdiIcon className="ms-auto" path={mdiChevronRight} size={14} />}
                                    </button>
                                ))}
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
