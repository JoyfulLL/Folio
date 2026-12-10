import { useEffect, useMemo, useRef, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { ItemIcon } from '@/components/base/item-icon';
import type { AccountInfoResponse } from '@/api/types';
import { ACCOUNT_CATEGORIES, categoryIdForBackendCategory } from '@/features/accounts/account-categories';
import { NormalizedText } from '@/core/text';
import {
    CheckedIcon,
    MobileSheet,
    SheetCloseButton,
    SheetLink,
    SheetList,
    SheetListItem,
    SheetPageContent,
    SheetSearchbar,
    SheetToolbar,
} from '@/features/mobile/sheets/mobile-sheet';
import { mdiGrid, mdiLayersOutline } from '@mdi/js';

interface MobileAccountSelectorProps {
    show: boolean;
    onClose: () => void;
    accounts: AccountInfoResponse[];
    selectedIds: string[];
    onSelect: (ids: string[]) => void;
    /** single = one leaf account, tap to select; multiple = filter picker with All/Multiple Accounts. */
    mode?: 'single' | 'multiple';
    title?: string;
}

interface FlatAccount {
    account: AccountInfoResponse;
    label: string;
    nested: boolean;
}

interface AccountGroup {
    id: string;
    name: string;
    icon: string;
    accounts: FlatAccount[];
}

function buildAccountGroups(
    accounts: AccountInfoResponse[],
    normalizedFilter: string,
    includeParentAccounts: boolean,
): AccountGroup[] {
    const groups: AccountGroup[] = ACCOUNT_CATEGORIES.map((category) => ({
        id: category.id,
        name: category.name,
        icon: category.icon,
        accounts: [],
    }));
    const groupMap = new Map(groups.map((group) => [group.id, group]));

    function visit(account: AccountInfoResponse, parentName: string, groupId: string): void {
        if (account.hidden) {
            return;
        }

        const children = (account.subAccounts ?? []).filter((child) => !child.hidden);
        const label = parentName ? `${parentName} › ${account.name}` : account.name;
        const matches = !normalizedFilter
            || NormalizedText.normalizeForSearch(label).includes(normalizedFilter)
            || NormalizedText.normalizeForSearch(account.name).includes(normalizedFilter);
        const group = groupMap.get(groupId) ?? groups[0];

        if (matches && (includeParentAccounts || children.length === 0)) {
            group.accounts.push({ account, label, nested: !!parentName });
        }

        for (const child of children) {
            const childGroupId = child.category ? categoryIdForBackendCategory(child.category) : groupId;
            visit(child, account.name, childGroupId);
        }
    }

    for (const account of accounts) {
        visit(account, '', categoryIdForBackendCategory(account.category));
    }

    return groups.filter((group) => group.accounts.length > 0);
}

function findGroupIdForAccount(accounts: AccountInfoResponse[], accountId: string): string | null {
    if (!accountId) {
        return null;
    }

    for (const account of accounts) {
        if (account.id === accountId) {
            return categoryIdForBackendCategory(account.category);
        }
        const child = (account.subAccounts ?? []).find((item) => item.id === accountId);
        if (child) {
            return categoryIdForBackendCategory(child.category || account.category);
        }
    }

    return null;
}

/** Framework7-style two-column account sheet: categories left, accounts right. */
export function MobileAccountSelector({
    show,
    onClose,
    accounts,
    selectedIds,
    onSelect,
    mode = 'multiple',
}: MobileAccountSelectorProps) {
    const single = mode === 'single';
    const [filter, setFilter] = useState('');
    const [primaryId, setPrimaryId] = useState('');
    const [multiple, setMultiple] = useState(false);
    const [draft, setDraft] = useState<string[]>(selectedIds);
    const selectedIdsRef = useRef(selectedIds);
    selectedIdsRef.current = selectedIds;

    const selected = useMemo(() => new Set(multiple ? draft : selectedIds), [multiple, draft, selectedIds]);
    const normalizedFilter = NormalizedText.normalizeForSearch(filter);
    const groups = useMemo(
        () => buildAccountGroups(accounts, normalizedFilter, !single),
        [accounts, normalizedFilter, single],
    );
    const activeGroup = groups.find((group) => group.id === primaryId) ?? groups[0] ?? null;

    useEffect(() => {
        if (!show) {
            return;
        }

        const initialIds = selectedIdsRef.current;
        setFilter('');
        setMultiple(initialIds.length > 1);
        setDraft(initialIds);
        setPrimaryId(findGroupIdForAccount(accounts, initialIds[0]) ?? '');
    }, [show, accounts]);

    function submit(ids: string[]): void {
        onSelect(ids);
        onClose();
    }

    function toggleDraft(id: string): void {
        setDraft((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    }

    return (
        <MobileSheet show={show} onClose={onClose} onOpen={() => setFilter('')} style={{ height: 'auto' }} className="mobile-account-sheet">
            <SheetToolbar
                left={<SheetCloseButton onClick={onClose} />}
                center={<SheetSearchbar value={filter} placeholder="Find account" onChange={setFilter} />}
                right={multiple ? <SheetLink text="Done" onClick={() => submit(draft)} /> : undefined}
            />
            <SheetPageContent className="margin-top">
                <div className="sheet-gap sheet-grid-2">
                    <div>
                        <div className="sheet-list-scroll sheet-list-scroll--310">
                            <SheetList dividers className="primary-list no-margin-vertical">
                                {!single && (
                                    <>
                                        <SheetListItem
                                            title="All Accounts"
                                            media={<MdiIcon path={mdiGrid} size={20} />}
                                            iconStart={<CheckedIcon checked={selectedIds.length === 0} />}
                                            onClick={() => submit([])}
                                        />
                                        <SheetListItem
                                            title="Multiple Accounts"
                                            media={<MdiIcon path={mdiLayersOutline} size={20} />}
                                            iconStart={<CheckedIcon checked={multiple} />}
                                            selected={multiple}
                                            onClick={() => {
                                                setDraft(selectedIdsRef.current);
                                                setMultiple(true);
                                            }}
                                        />
                                    </>
                                )}
                                {groups.map((group) => {
                                    const active = group.id === activeGroup?.id;
                                    return (
                                        <SheetListItem
                                            key={group.id}
                                            title={group.name}
                                            after={<span className="list-item-showing">{active ? '›' : ''}</span>}
                                            selected={active}
                                            media={<MdiIcon path={group.icon} size={20} />}
                                            onClick={() => setPrimaryId(group.id)}
                                        />
                                    );
                                })}
                                {groups.length === 0 && <SheetListItem title="No available account" />}
                            </SheetList>
                        </div>
                    </div>
                    <div>
                        <div className="sheet-list-scroll sheet-list-scroll--310">
                            <SheetList dividers className="secondary-list no-margin-vertical">
                                {activeGroup?.accounts.map(({ account, label, nested }) => {
                                    const isSelected = selected.has(account.id);
                                    return (
                                        <SheetListItem
                                            key={account.id}
                                            className={nested ? 'account-sub-item' : undefined}
                                            title={label}
                                            selected={isSelected}
                                            iconStart={<CheckedIcon checked={isSelected} />}
                                            media={(
                                                <ItemIcon
                                                    type="account"
                                                    iconType={account.iconType}
                                                    iconId={account.icon}
                                                    color={account.color}
                                                    size={22}
                                                />
                                            )}
                                            onClick={() => {
                                                if (multiple) {
                                                    toggleDraft(account.id);
                                                } else {
                                                    submit([account.id]);
                                                }
                                            }}
                                        />
                                    );
                                })}
                                {!activeGroup && <SheetListItem title="No available account" />}
                            </SheetList>
                        </div>
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}
