import { useEffect, useMemo, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { ItemIcon } from '@/components/base/item-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import type { TransactionCategoryInfoResponse } from '@/api/types';
import { mdiChevronRight, mdiMagnify } from '@mdi/js';
import { findPrimaryCategory, visibleChildren } from './add-transaction-utils';

interface CategorySelectProps {
    categories: TransactionCategoryInfoResponse[];
    value: string;
    onChange: (id: string) => void;
}

export function CategorySelect({ categories, value, onChange }: CategorySelectProps) {
    const [filter, setFilter] = useState('');
    const selectedPrimary = useMemo(() => findPrimaryCategory(categories, value), [categories, value]);
    const [activePrimaryId, setActivePrimaryId] = useState<string | null>(
        () => selectedPrimary?.id ?? categories[0]?.id ?? null,
    );

    useEffect(() => {
        if (!categories.some((category) => category.id === activePrimaryId)) {
            setActivePrimaryId(selectedPrimary?.id ?? categories[0]?.id ?? null);
        }
    }, [categories, selectedPrimary?.id, activePrimaryId]);

    const normalizedFilter = filter.trim().toLowerCase();
    const filteredCategories = useMemo(
        () => categories.filter((category) => (
            !normalizedFilter
            || category.name.toLowerCase().includes(normalizedFilter)
            || (category.subCategories ?? []).some((child) => child.name.toLowerCase().includes(normalizedFilter))
        )),
        [categories, normalizedFilter],
    );
    const activePrimary = filteredCategories.find((category) => category.id === activePrimaryId) ?? filteredCategories[0] ?? null;
    const activePrimaryMatchesFilter = !!activePrimary && activePrimary.name.toLowerCase().includes(normalizedFilter);
    const secondaryItems = activePrimary
        ? visibleChildren(activePrimary).filter((item) => (
            !normalizedFilter
            || activePrimaryMatchesFilter
            || item.name.toLowerCase().includes(normalizedFilter)
        ))
        : [];
    const selectedItem = selectedPrimary
        ? visibleChildren(selectedPrimary).find((item) => item.id === value)
        : undefined;

    return (
        <Menu
            portal
            matchTriggerWidth
            className="w-full"
            panelClassName="folio-category-picker__panel"
            trigger={({ toggle }) => (
                <button
                    type="button"
                    className="folio-select folio-select--button"
                    onClick={() => {
                        setFilter('');
                        setActivePrimaryId(selectedPrimary?.id ?? categories[0]?.id ?? null);
                        toggle();
                    }}
                >
                    {selectedItem ? (
                        <span className="flex min-w-0 items-center gap-2">
                            <ItemIcon type="category" iconType={selectedItem.iconType} iconId={selectedItem.icon} color={selectedItem.color} size={24} />
                            <span className="text-truncate">
                                {selectedPrimary && selectedPrimary.id !== selectedItem.id
                                    ? `${selectedPrimary.name} › ${selectedItem.name}`
                                    : selectedItem.name}
                            </span>
                        </span>
                    ) : (
                        <span className="text-medium-emphasis">Category</span>
                    )}
                </button>
            )}
        >
            {(close) => (
                <div className="folio-category-picker">
                    <label className="folio-category-picker__search">
                        <MdiIcon path={mdiMagnify} size={18} />
                        <input
                            type="text"
                            autoComplete="off"
                            placeholder="Find category"
                            value={filter}
                            onChange={(event) => setFilter(event.target.value)}
                        />
                    </label>

                    {filteredCategories.length === 0 ? (
                        <div className="folio-category-picker__empty">
                            {normalizedFilter ? 'No matching category' : 'No available category'}
                        </div>
                    ) : (
                        <div className="folio-category-picker__columns">
                            <div className="folio-category-picker__column" role="listbox" aria-label="Primary categories">
                                {filteredCategories.map((category) => (
                                    <button
                                        key={category.id}
                                        type="button"
                                        className={cn(
                                            'folio-category-picker__item',
                                            category.id === activePrimary?.id && 'folio-category-picker__item--active',
                                        )}
                                        onClick={() => {
                                            setActivePrimaryId(category.id);
                                            const first = visibleChildren(category)[0];
                                            if (first) {
                                                onChange(first.id);
                                            }
                                        }}
                                    >
                                        <ItemIcon type="category" iconType={category.iconType} iconId={category.icon} color={category.color} size={22} />
                                        <span className="text-truncate">{category.name}</span>
                                        {visibleChildren(category).length > 1 && (
                                            <MdiIcon className="ms-auto opacity-50" path={mdiChevronRight} size={18} />
                                        )}
                                    </button>
                                ))}
                            </div>

                            <div className="folio-category-picker__column" role="listbox" aria-label="Subcategories">
                                {secondaryItems.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className={cn(
                                            'folio-category-picker__item',
                                            item.id === value && 'folio-category-picker__item--active',
                                        )}
                                        onClick={() => {
                                            onChange(item.id);
                                            close();
                                        }}
                                    >
                                        <ItemIcon type="category" iconType={item.iconType} iconId={item.icon} color={item.color} size={22} />
                                        <span className="text-truncate">{item.name}</span>
                                    </button>
                                ))}
                                {secondaryItems.length === 0 && (
                                    <div className="folio-category-picker__empty">No available category</div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </Menu>
    );
}
