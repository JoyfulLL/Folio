import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MdiIcon } from '@/app/mdi-icon';
import { ItemIcon } from '@/components/base/item-icon';
import { cn } from '@/shared/lib/utils';
import type { TransactionCategoryInfoResponse } from '@/api/types';
import { mdiCheck, mdiChevronDown, mdiGrid, mdiLayersOutline } from '@mdi/js';

const CATEGORY_TYPE_LABELS: Record<number, string> = {
    1: 'Income',
    2: 'Expense',
    3: 'Transfer',
};

interface CategoryGroup {
    type: number;
    label: string;
    categories: TransactionCategoryInfoResponse[];
}

interface MobileCategorySelectorProps {
    show: boolean;
    onClose: () => void;
    categories: Record<string, TransactionCategoryInfoResponse[]>;
    selectedIds: string[];
    onSelect: (ids: string[]) => void;
}

function visibleCategories(categories: TransactionCategoryInfoResponse[], selected: Set<string>): TransactionCategoryInfoResponse[] {
    return categories.filter((category) => !category.hidden || selected.has(category.id));
}

function hasSubCategoryInSelection(category: TransactionCategoryInfoResponse, selected: Set<string>): boolean {
    return (category.subCategories ?? []).some((sub) => selected.has(sub.id) || hasSubCategoryInSelection(sub, selected));
}

/**
 * Native-style category selector (Framework7 accordion popover): grouped by
 * type, primary categories expand into a nested "All" row and sub-categories.
 */
export function MobileCategorySelector({
    show,
    onClose,
    categories,
    selectedIds,
    onSelect,
}: MobileCategorySelectorProps) {
    const [expanded, setExpanded] = useState<string[]>([]);
    const [multiple, setMultiple] = useState(false);
    const [draft, setDraft] = useState<string[]>(selectedIds);
    const selectedIdsRef = useRef(selectedIds);
    selectedIdsRef.current = selectedIds;

    useEffect(() => {
        if (!show) {
            return;
        }
        setExpanded([]);
        setMultiple(false);
        setDraft(selectedIdsRef.current);
    }, [show]);

    const selected = useMemo(() => new Set(multiple ? draft : selectedIds), [multiple, draft, selectedIds]);

    const groups = useMemo<CategoryGroup[]>(() => Object.entries(categories)
        .map(([type, items]) => ({
            type: Number(type),
            label: CATEGORY_TYPE_LABELS[Number(type)] ?? 'Other',
            categories: visibleCategories(items ?? [], selected),
        }))
        .filter((group) => group.categories.length > 0)
        .sort((left, right) => left.type - right.type), [categories, selected]);

    function submit(ids: string[]): void {
        onSelect(ids);
        onClose();
    }

    function close(): void {
        if (multiple) {
            submit(draft);
        } else {
            onClose();
        }
    }

    useEffect(() => {
        if (!show) {
            return;
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                close();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    });

    if (!show) {
        return null;
    }

    function toggle(id: string): void {
        setDraft((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    }

    function choose(ids: string[]): void {
        if (multiple) {
            ids.forEach((id) => toggle(id));
            return;
        }
        submit(ids);
    }

    function toggleExpanded(id: string): void {
        setExpanded((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    }

    return createPortal(
        <div className="mobile-native-selector">
            <button type="button" className="mobile-native-selector__backdrop" aria-label="Close category selector" onClick={close} />
            <div className="mobile-native-selector__panel" role="dialog" aria-label="Select category">
                <button
                    type="button"
                    className={cn('mobile-native-selector__row', selected.size === 0 && 'mobile-native-selector__row--selected')}
                    onClick={() => (multiple ? submit([]) : choose([]))}
                >
                    <span className="mobile-native-selector__icon"><MdiIcon path={mdiGrid} size={20} /></span>
                    <span className="mobile-native-selector__label">All</span>
                    {selected.size === 0 && <MdiIcon path={mdiCheck} size={20} className="mobile-native-selector__check" />}
                </button>
                <button
                    type="button"
                    className={cn('mobile-native-selector__row', multiple && 'mobile-native-selector__row--selected')}
                    onClick={() => {
                        setDraft(selectedIdsRef.current);
                        setMultiple(true);
                    }}
                >
                    <span className="mobile-native-selector__icon"><MdiIcon path={mdiLayersOutline} size={20} /></span>
                    <span className="mobile-native-selector__label">Multiple Categories</span>
                    {multiple && <MdiIcon path={mdiCheck} size={20} className="mobile-native-selector__check" />}
                </button>

                {groups.map((group) => (
                    <div key={group.type} className="mobile-native-selector__group">
                        <div className="mobile-native-selector__heading">{group.label}</div>
                        {group.categories.map((category) => {
                            const subCategories = visibleCategories(category.subCategories ?? [], selected);
                            const isExpanded = expanded.includes(category.id);
                            const isSelected = selected.has(category.id) || hasSubCategoryInSelection(category, selected);
                            return (
                                <div key={category.id}>
                                    <button
                                        type="button"
                                        className={cn('mobile-native-selector__row', isSelected && 'mobile-native-selector__row--selected')}
                                        onClick={() => (subCategories.length > 0 ? toggleExpanded(category.id) : choose([category.id]))}
                                    >
                                        <span className="mobile-native-selector__icon">
                                            <ItemIcon
                                                type="category"
                                                iconType={category.iconType}
                                                iconId={category.icon}
                                                color={category.color}
                                                size={20}
                                            />
                                        </span>
                                        <span className="mobile-native-selector__label">{category.name}</span>
                                        {isSelected && <MdiIcon path={mdiCheck} size={18} className="mobile-native-selector__check" />}
                                        {subCategories.length > 0 && (
                                            <MdiIcon
                                                path={mdiChevronDown}
                                                size={20}
                                                className={cn('mobile-native-selector__chevron', isExpanded && 'mobile-native-selector__chevron--expanded')}
                                            />
                                        )}
                                    </button>
                                    {isExpanded && subCategories.length > 0 && (
                                        <div className="mobile-native-selector__sublist">
                                            <button
                                                type="button"
                                                className={cn('mobile-native-selector__row', selected.has(category.id) && 'mobile-native-selector__row--selected')}
                                                onClick={() => choose([category.id])}
                                            >
                                                <span className="mobile-native-selector__icon"><MdiIcon path={mdiGrid} size={18} /></span>
                                                <span className="mobile-native-selector__label">All</span>
                                                {selected.has(category.id) && <MdiIcon path={mdiCheck} size={18} className="mobile-native-selector__check" />}
                                            </button>
                                            {subCategories.map((sub) => (
                                                <button
                                                    key={sub.id}
                                                    type="button"
                                                    className={cn('mobile-native-selector__row', selected.has(sub.id) && 'mobile-native-selector__row--selected')}
                                                    onClick={() => choose([sub.id])}
                                                >
                                                    <span className="mobile-native-selector__icon">
                                                        <ItemIcon
                                                            type="category"
                                                            iconType={sub.iconType}
                                                            iconId={sub.icon}
                                                            color={sub.color}
                                                            size={18}
                                                        />
                                                    </span>
                                                    <span className="mobile-native-selector__label">{sub.name}</span>
                                                    {selected.has(sub.id) && <MdiIcon path={mdiCheck} size={18} className="mobile-native-selector__check" />}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ))}

                {multiple && (
                    <button type="button" className="mobile-native-selector__done" onClick={() => submit(draft)}>Done</button>
                )}
            </div>
        </div>,
        document.body,
    );
}
