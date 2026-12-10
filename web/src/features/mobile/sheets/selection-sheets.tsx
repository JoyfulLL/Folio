import { useMemo, useState } from 'react';
import { NormalizedText } from '@/core/text';
import { ti } from '@/locales/t';
import { cn } from '@/shared/lib/utils';
import { ItemIcon } from './selection-utils';
import {
    MobileSheet,
    CheckedIcon,
    SheetCloseButton,
    SheetList,
    SheetListItem,
    SheetPageContent,
    SheetSearchbar,
    SheetToolbar,
} from './mobile-sheet';

type RecordItem = Record<string, unknown>;

function getField(item: unknown, field?: string): unknown {
    if (!field || !item || typeof item !== 'object') {
        return undefined;
    }
    return (item as RecordItem)[field];
}

function getItemValue(item: unknown, index: number, field: string | undefined, valueType: 'item' | 'index'): unknown {
    if (valueType === 'index') {
        return index;
    }
    if (field) {
        return getField(item, field);
    }
    return item;
}

/* ------------------------------------------------------------------ */
/* ListItemSelectionSheet                                              */
/* ------------------------------------------------------------------ */

export interface ListItemSelectionSheetProps {
    show: boolean;
    onClose: () => void;
    value: unknown;
    onConfirm: (value: unknown) => void;
    items: unknown[];
    valueType: 'item' | 'index';
    keyField?: string;
    valueField?: string;
    titleField: string;
    titleI18n?: boolean;
    afterField?: string;
    afterI18n?: boolean;
    iconType?: string;
    iconTypeField?: string;
    iconField?: string;
    colorField?: string;
    hiddenField?: string;
}

export function ListItemSelectionSheet(props: ListItemSelectionSheetProps) {
    const {
        show, onClose, value, onConfirm, items, valueType, titleField, titleI18n,
    } = props;
    const [current, setCurrent] = useState<unknown>(value);

    const heightClass = items.length > 10
        ? 'list-item-selection-huge-sheet'
        : items.length > 6 ? 'list-item-selection-large-sheet' : 'list-item-selection-default-sheet';

    function select(item: unknown, index: number): void {
        const next = getItemValue(item, index, props.valueField, valueType);
        setCurrent(next);
        onConfirm(next);
        onClose();
    }

    function isSelected(item: unknown, index: number): boolean {
        return getItemValue(item, index, props.valueField, valueType) === current;
    }

    return (
        <MobileSheet show={show} onClose={onClose} className={heightClass} style={{ height: 310 }}>
            <SheetToolbar left={<SheetCloseButton onClick={onClose} />} />
            <SheetPageContent className="margin-top">
                <SheetList dividers className="no-margin-vertical">
                    {items.map((item, index) => {
                        const hidden = !!getField(item, props.hiddenField);
                        const title = ti(String(getField(item, titleField) ?? ''), titleI18n);
                        const after = props.afterField ? ti(String(getField(item, props.afterField) ?? ''), props.afterI18n) : undefined;
                        const iconId = getField(item, props.iconField);
                        const iconType = props.iconType ?? String(getField(item, props.iconTypeField) ?? '');
                        const color = getField(item, props.colorField);
                        return (
                            <SheetListItem
                                key={String(getItemValue(item, index, props.keyField, valueType))}
                                title={title}
                                after={after}
                                hidden={hidden}
                                selected={isSelected(item, index)}
                                iconStart={<CheckedIcon checked={isSelected(item, index)} />}
                                media={props.iconField && iconId !== undefined
                                    ? <ItemIcon iconType={iconType} iconId={String(iconId)} color={color ? String(color) : undefined} />
                                    : undefined}
                                onClick={() => select(item, index)}
                            />
                        );
                    })}
                </SheetList>
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* TwoColumnListItemSelectionSheet                                     */
/* ------------------------------------------------------------------ */

export interface TwoColumnSelectionProps {
    show: boolean;
    onClose: () => void;
    value: unknown;
    onConfirm: (value: unknown) => void;
    items: RecordItem[];
    primaryValueField?: string;
    primaryTitleField?: string;
    primaryTitleI18n?: boolean;
    primaryHeaderField?: string;
    primaryFooterField?: string;
    primaryKeyField?: string;
    primaryIconField?: string;
    primaryIconType?: string;
    primaryIconTypeField?: string;
    primaryColorField?: string;
    primaryHiddenField?: string;
    primarySubItemsField: string;
    secondaryValueField?: string;
    secondaryTitleField?: string;
    secondaryTitleI18n?: boolean;
    secondaryKeyField?: string;
    secondaryIconField?: string;
    secondaryIconType?: string;
    secondaryIconTypeField?: string;
    secondaryColorField?: string;
    secondaryHiddenField?: string;
    enableFilter?: boolean;
    filterPlaceholder?: string;
    filterNoItemsText?: string;
}

export function TwoColumnListItemSelectionSheet(props: TwoColumnSelectionProps) {
    const { show, onClose, value, onConfirm, items } = props;
    const [filter, setFilter] = useState('');
    const [primaryValue, setPrimaryValue] = useState<unknown>(() => getPrimaryBySecondary(value));
    const [secondaryValue, setSecondaryValue] = useState<unknown>(value);

    function getPrimaryBySecondary(secondary: unknown): unknown {
        for (const item of items) {
            const subItems = getField(item, props.primarySubItemsField) as RecordItem[] | undefined;
            if (!subItems) continue;
            for (const sub of subItems) {
                const subValue = props.secondaryValueField ? getField(sub, props.secondaryValueField) : sub;
                if (subValue === secondary) {
                    return props.primaryValueField ? getField(item, props.primaryValueField) : item;
                }
            }
        }
        return undefined;
    }

    const normalizedFilter = NormalizedText.normalizeForSearch(filter ?? '');
    const filteredItems = useMemo(() => {
        return items.filter((item) => {
            if (props.primaryHiddenField && getField(item, props.primaryHiddenField)) return false;
            if (!props.enableFilter || !normalizedFilter) return true;
            if (props.primaryTitleField) {
                const title = ti(String(getField(item, props.primaryTitleField) ?? ''), props.primaryTitleI18n);
                if (NormalizedText.normalizeForSearch(title).includes(normalizedFilter)) return true;
            }
            const subItems = getField(item, props.primarySubItemsField) as RecordItem[] | undefined;
            return (subItems ?? []).some((sub) => {
                if (props.secondaryHiddenField && getField(sub, props.secondaryHiddenField)) return false;
                if (!props.secondaryTitleField) return false;
                const title = ti(String(getField(sub, props.secondaryTitleField) ?? ''), props.secondaryTitleI18n);
                return NormalizedText.normalizeForSearch(title).includes(normalizedFilter);
            });
        });
    }, [items, normalizedFilter, props.enableFilter, props.primaryHiddenField, props.primaryTitleField, props.primaryTitleI18n, props.primarySubItemsField, props.secondaryHiddenField, props.secondaryTitleField, props.secondaryTitleI18n]);

    const selectedPrimary = items.find((item) => (
        props.primaryValueField ? getField(item, props.primaryValueField) === primaryValue : item === primaryValue
    )) ?? (primaryValue as RecordItem);

    const subItems = (selectedPrimary && getField(selectedPrimary, props.primarySubItemsField) as RecordItem[]) || [];
    const filteredSubItems = subItems.filter((sub) => {
        if (props.secondaryHiddenField && getField(sub, props.secondaryHiddenField)) return false;
        if (!props.enableFilter || !normalizedFilter) return true;
        if (props.primaryTitleField) {
            const title = ti(String(getField(selectedPrimary, props.primaryTitleField) ?? ''), props.primaryTitleI18n);
            if (NormalizedText.normalizeForSearch(title).includes(normalizedFilter)) return true;
        }
        if (props.secondaryTitleField) {
            const title = ti(String(getField(sub, props.secondaryTitleField) ?? ''), props.secondaryTitleI18n);
            return NormalizedText.normalizeForSearch(title).includes(normalizedFilter);
        }
        return true;
    });

    function isSecondarySelected(sub: RecordItem): boolean {
        const subValue = props.secondaryValueField ? getField(sub, props.secondaryValueField) : sub;
        return subValue === secondaryValue;
    }

    function selectPrimary(item: RecordItem): void {
        setPrimaryValue(props.primaryValueField ? getField(item, props.primaryValueField) : item);
    }

    function selectSecondary(sub: RecordItem): void {
        const next = props.secondaryValueField ? getField(sub, props.secondaryValueField) : sub;
        setSecondaryValue(next);
        onConfirm(next);
        onClose();
    }

    return (
        <MobileSheet show={show} onClose={onClose} style={{ height: 'auto' }}>
            <SheetToolbar
                left={<SheetCloseButton onClick={onClose} />}
                center={props.enableFilter ? (
                    <SheetSearchbar
                        value={filter}
                        placeholder={props.filterPlaceholder}
                        onChange={(next) => { setFilter(next); setPrimaryValue(undefined); }}
                    />
                ) : undefined}
            />
            <SheetPageContent className="margin-top">
                <div className="sheet-gap sheet-grid-2">
                    <div>
                        <div className="sheet-list-scroll sheet-list-scroll--310">
                            <SheetList dividers className="primary-list no-margin-vertical">
                                {filteredItems.map((item, index) => {
                                    const selected = props.primaryValueField
                                        ? getField(item, props.primaryValueField) === primaryValue
                                        : item === primaryValue;
                                    return (
                                        <SheetListItem
                                            key={String(props.primaryKeyField ? getField(item, props.primaryKeyField) : index)}
                                            title={props.primaryTitleField ? ti(String(getField(item, props.primaryTitleField) ?? ''), props.primaryTitleI18n) : ''}
                                            after={<span className="list-item-showing">{selected ? '›' : ''}</span>}
                                            selected={selected}
                                            media={props.primaryIconField && getField(item, props.primaryIconField) !== undefined
                                                ? <ItemIcon iconType={props.primaryIconType ?? String(getField(item, props.primaryIconTypeField) ?? '')} iconId={String(getField(item, props.primaryIconField))} color={props.primaryColorField ? String(getField(item, props.primaryColorField)) : undefined} />
                                                : undefined}
                                            onClick={() => selectPrimary(item)}
                                        />
                                    );
                                })}
                                {filteredItems.length === 0 && <SheetListItem title={props.filterNoItemsText ?? ''} />}
                            </SheetList>
                        </div>
                    </div>
                    <div>
                        {subItems.length > 0 && (
                            <div className="sheet-list-scroll sheet-list-scroll--310">
                                <SheetList dividers className="secondary-list no-margin-vertical">
                                    {filteredSubItems.map((sub, index) => {
                                        const selected = isSecondarySelected(sub);
                                        return (
                                            <SheetListItem
                                                key={String(props.secondaryKeyField ? getField(sub, props.secondaryKeyField) : index)}
                                                title={props.secondaryTitleField ? ti(String(getField(sub, props.secondaryTitleField) ?? ''), props.secondaryTitleI18n) : ''}
                                                selected={selected}
                                                iconStart={selected ? <CheckedIcon checked /> : undefined}
                                                media={props.secondaryIconField && getField(sub, props.secondaryIconField) !== undefined
                                                    ? <ItemIcon iconType={props.secondaryIconType ?? String(getField(sub, props.secondaryIconTypeField) ?? '')} iconId={String(getField(sub, props.secondaryIconField))} color={props.secondaryColorField ? String(getField(sub, props.secondaryColorField)) : undefined} />
                                                    : undefined}
                                                onClick={() => selectSecondary(sub)}
                                            />
                                        );
                                    })}
                                </SheetList>
                            </div>
                        )}
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* TreeViewSelectionSheet                                              */
/* ------------------------------------------------------------------ */

export interface TreeViewSelectionProps {
    show: boolean;
    onClose: () => void;
    value: unknown;
    onConfirm: (value: unknown) => void;
    items: RecordItem[];
    primaryKeyField?: string;
    primaryTitleField?: string;
    primaryTitleI18n?: boolean;
    primaryIconField?: string;
    primaryIconType?: string;
    primaryIconTypeField?: string;
    primaryColorField?: string;
    primarySubItemsField: string;
    secondaryKeyField?: string;
    secondaryValueField?: string;
    secondaryTitleField?: string;
    secondaryTitleI18n?: boolean;
    secondaryIconField?: string;
    secondaryIconType?: string;
    secondaryIconTypeField?: string;
    secondaryColorField?: string;
    secondaryHiddenField?: string;
    enableFilter?: boolean;
    filterPlaceholder?: string;
    filterNoItemsText?: string;
}

export function TreeViewSelectionSheet(props: TreeViewSelectionProps) {
    const { show, onClose, value, onConfirm, items } = props;
    const [filter, setFilter] = useState('');
    const [current, setCurrent] = useState<unknown>(value);
    const [expanded, setExpanded] = useState<Set<number>>(() => new Set());

    const normalizedFilter = NormalizedText.normalizeForSearch(filter ?? '');
    const filteredItems = useMemo(() => items.filter((item) => {
        if (!props.enableFilter || !normalizedFilter) return true;
        if (props.primaryTitleField) {
            const title = ti(String(getField(item, props.primaryTitleField) ?? ''), props.primaryTitleI18n);
            if (NormalizedText.normalizeForSearch(title).includes(normalizedFilter)) return true;
        }
        return ((getField(item, props.primarySubItemsField) as RecordItem[]) ?? []).some((sub) => {
            if (props.secondaryHiddenField && getField(sub, props.secondaryHiddenField)) return false;
            if (!props.secondaryTitleField) return false;
            const title = ti(String(getField(sub, props.secondaryTitleField) ?? ''), props.secondaryTitleI18n);
            return NormalizedText.normalizeForSearch(title).includes(normalizedFilter);
        });
    }), [items, normalizedFilter, props.enableFilter, props.primaryTitleField, props.primaryTitleI18n, props.primarySubItemsField, props.secondaryHiddenField, props.secondaryTitleField, props.secondaryTitleI18n]);

    const visibleCount = items.reduce((sum, item) => sum + ((getField(item, props.primarySubItemsField) as RecordItem[]) ?? []).length, 0);
    const heightClass = visibleCount > 6
        ? 'tree-view-selection-huge-sheet'
        : visibleCount > 2 ? 'tree-view-selection-large-sheet' : 'tree-view-selection-default-sheet';

    function selectPrimary(index: number): void {
        setExpanded((previous) => {
            const next = new Set(previous);
            if (next.has(index)) next.delete(index); else next.add(index);
            return next;
        });
    }

    function isSecondarySelected(sub: RecordItem): boolean {
        const subValue = props.secondaryValueField ? getField(sub, props.secondaryValueField) : sub;
        return subValue === current;
    }

    function selectSecondary(sub: RecordItem): void {
        const next = props.secondaryValueField ? getField(sub, props.secondaryValueField) : sub;
        setCurrent(next);
        onConfirm(next);
        onClose();
    }

    return (
        <MobileSheet show={show} onClose={onClose} className={heightClass}>
            <SheetToolbar
                left={<SheetCloseButton onClick={onClose} />}
                center={props.enableFilter ? (
                    <SheetSearchbar value={filter} placeholder={props.filterPlaceholder} onChange={setFilter} />
                ) : undefined}
            />
            <SheetPageContent className="margin-top">
                {items.length === 0 && <SheetList><SheetListItem title={props.filterNoItemsText ?? ''} /></SheetList>}
                <div className="f7-treeview">
                    {filteredItems.map((item, index) => {
                        const subItems = (getField(item, props.primarySubItemsField) as RecordItem[]) ?? [];
                        const isExpanded = expanded.has(index) || !!normalizedFilter;
                        return (
                            <div key={String(props.primaryKeyField ? getField(item, props.primaryKeyField) : index)} className="f7-treeview-item">
                                <button type="button" className="f7-treeview-item__row" onClick={() => selectPrimary(index)}>
                                    {props.primaryIconField && getField(item, props.primaryIconField) !== undefined && (
                                        <ItemIcon iconType={props.primaryIconType ?? String(getField(item, props.primaryIconTypeField) ?? '')} iconId={String(getField(item, props.primaryIconField))} color={props.primaryColorField ? String(getField(item, props.primaryColorField)) : undefined} />
                                    )}
                                    <span>{props.primaryTitleField ? ti(String(getField(item, props.primaryTitleField) ?? ''), props.primaryTitleI18n) : ''}</span>
                                </button>
                                {isExpanded && (
                                    <div className="f7-treeview-item__children">
                                        {subItems.map((sub, subIndex) => {
                                            const selected = isSecondarySelected(sub);
                                            return (
                                                <button
                                                    key={String(props.secondaryKeyField ? getField(sub, props.secondaryKeyField) : subIndex)}
                                                    type="button"
                                                    className={cn('f7-treeview-item__child', selected && 'treeview-item-selected')}
                                                    onClick={() => selectSecondary(sub)}
                                                >
                                                    {props.secondaryIconField && getField(sub, props.secondaryIconField) !== undefined && (
                                                        <ItemIcon iconType={props.secondaryIconType ?? String(getField(sub, props.secondaryIconTypeField) ?? '')} iconId={String(getField(sub, props.secondaryIconField))} color={props.secondaryColorField ? String(getField(sub, props.secondaryColorField)) : undefined} />
                                                    )}
                                                    <span>{props.secondaryTitleField ? ti(String(getField(sub, props.secondaryTitleField) ?? ''), props.secondaryTitleI18n) : ''}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* ListItemSelectionPopup — full-screen popup                          */
/* ------------------------------------------------------------------ */

export interface ListItemSelectionPopupProps extends ListItemSelectionSheetProps {
    title?: string;
    enableFilter?: boolean;
    filterPlaceholder?: string;
    filterNoItemsText?: string;
    afterI18n?: boolean;
}

export function ListItemSelectionPopup(props: ListItemSelectionPopupProps) {
    const { show, onClose, value, onConfirm, items, valueType, titleField, titleI18n } = props;
    const [filter, setFilter] = useState('');
    const [current, setCurrent] = useState<unknown>(value);
    const [showSearchbar, setShowSearchbar] = useState(false);

    const normalizedFilter = NormalizedText.normalizeForSearch(filter ?? '');
    const filteredItems = items.filter((item) => {
        if (!props.enableFilter || !normalizedFilter) return true;
        if (valueType === 'index') {
            return NormalizedText.normalizeForSearch(String(item)).includes(normalizedFilter);
        }
        if (props.hiddenField && getField(item, props.hiddenField)) return false;
        const title = ti(String(getField(item, titleField) ?? ''), titleI18n);
        if (NormalizedText.normalizeForSearch(title).includes(normalizedFilter)) return true;
        const after = props.afterField ? ti(String(getField(item, props.afterField) ?? ''), props.afterI18n) : '';
        return NormalizedText.normalizeForSearch(after).includes(normalizedFilter);
    });

    function select(item: unknown, index: number): void {
        const next = getItemValue(item, index, props.valueField, valueType);
        setCurrent(next);
        onConfirm(next);
        onClose();
    }

    return (
        <MobileSheet show={show} onClose={onClose} className="list-item-selection-popup" style={{ height: '100dvh' }}>
            <div className="mobile-navbar">
                <div className="mobile-navbar__side">
                    <SheetCloseButton onClick={onClose} />
                </div>
                {showSearchbar && props.enableFilter ? (
                    <SheetSearchbar value={filter} placeholder={props.filterPlaceholder} onChange={setFilter} />
                ) : (
                    <h1 className="mobile-navbar__title">{props.title}</h1>
                )}
                <div className="mobile-navbar__side mobile-navbar__side--end">
                    {props.enableFilter && !showSearchbar && (
                        <button type="button" className="f7-link" onClick={() => setShowSearchbar(true)} aria-label="Search">⌕</button>
                    )}
                </div>
            </div>
            <SheetPageContent>
                <SheetList dividers className="no-margin">
                    {filteredItems.map((item, index) => {
                        const selected = getItemValue(item, index, props.valueField, valueType) === current;
                        const after = props.afterField ? ti(String(getField(item, props.afterField) ?? ''), props.afterI18n) : undefined;
                        const iconId = getField(item, props.iconField);
                        return (
                            <SheetListItem
                                key={String(getItemValue(item, index, props.keyField, valueType))}
                                title={ti(String(getField(item, titleField) ?? ''), titleI18n)}
                                after={after && <small>{after}</small>}
                                hidden={!!getField(item, props.hiddenField)}
                                selected={selected}
                                iconStart={<CheckedIcon checked={selected} />}
                                media={props.iconField && iconId !== undefined
                                    ? <ItemIcon iconType={props.iconType ?? String(getField(item, props.iconTypeField) ?? '')} iconId={String(iconId)} color={props.colorField ? String(getField(item, props.colorField)) : undefined} />
                                    : undefined}
                                onClick={() => select(item, index)}
                            />
                        );
                    })}
                    {filteredItems.length === 0 && <SheetListItem title={props.filterNoItemsText ?? ''} />}
                </SheetList>
            </SheetPageContent>
        </MobileSheet>
    );
}
