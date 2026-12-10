import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { mdiClose } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { listAccounts } from '@/api/accounts';
import { listCategories } from '@/api/categories';
import { listTags } from '@/api/tags';
import { flattenCategories } from '@/features/overview/overview-data';
import { cn } from '@/shared/lib/utils';

export type WidgetEntityKind = 'account' | 'category' | 'tag';

export interface WidgetEntityOption {
    id: string;
    name: string;
    group: string;
}

interface WidgetEntityPickerProps {
    open: boolean;
    kind: WidgetEntityKind;
    title: string;
    value: string[];
    includeHidden?: boolean;
    tagType?: number;
    onTagTypeChange?: (type: number) => void;
    onConfirm: (value: string[]) => void;
    onClose: () => void;
}

const TAG_FILTER_TYPES = [
    { value: 0, label: 'Include any selected tag' },
    { value: 1, label: 'Include all selected tags' },
    { value: 2, label: 'Exclude any selected tag' },
    { value: 3, label: 'Exclude all selected tags' },
];

export function parseWidgetTagFilter(value: unknown): { type: number; ids: string[] } {
    if (typeof value !== 'string' || !value || value === 'none') {
        return { type: 0, ids: [] };
    }

    const [rawType, rawIds] = value.split(':');
    const type = Number(rawType);
    return {
        type: TAG_FILTER_TYPES.some((item) => item.value === type) ? type : 0,
        ids: (rawIds ?? '').split(',').filter(Boolean),
    };
}

export function buildWidgetTagFilter(type: number, ids: string[]): string {
    return ids.length > 0 ? `${type}:${ids.join(',')}` : '';
}

export function WidgetEntityPicker({
    open,
    kind,
    title,
    value,
    includeHidden = true,
    tagType = 0,
    onTagTypeChange,
    onConfirm,
    onClose,
}: WidgetEntityPickerProps) {
    const [options, setOptions] = useState<WidgetEntityOption[]>([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState<string[]>(value);

    useEffect(() => {
        if (!open) return;

        setSelected(value);
        setSearch('');
        setLoading(true);

        void Promise.all([
            listAccounts({ visibleOnly: false }),
            listCategories(),
            listTags(),
        ]).then(([accounts, categories, tags]) => {
            const accountById = new Map(accounts.map((account) => [account.id, account]));
            const next: WidgetEntityOption[] = [];

            if (kind === 'account') {
                for (const account of accounts) {
                    if (!includeHidden && account.hidden) continue;
                    const parent = account.parentId && account.parentId !== '0' ? accountById.get(account.parentId) : undefined;
                    next.push({
                        id: account.id,
                        name: account.name,
                        group: parent?.name ?? 'Accounts',
                    });
                }
            } else if (kind === 'category') {
                for (const category of flattenCategories(categories).values()) {
                    next.push({
                        id: category.id,
                        name: category.name,
                        group: category.type === 1 ? 'Income' : category.type === 2 ? 'Expense' : 'Transfer',
                    });
                }
            } else {
                for (const tag of tags) {
                    next.push({ id: tag.id, name: tag.name, group: 'Tags' });
                }
            }

            setOptions(next);
        }).catch(() => setOptions([])).finally(() => setLoading(false));
    }, [open, kind, includeHidden, value]);

    const filtered = useMemo(() => {
        const needle = search.trim().toLowerCase();
        return options.filter((option) => !needle || option.name.toLowerCase().includes(needle));
    }, [options, search]);

    function toggle(id: string): void {
        setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    }

    if (!open) return null;

    return createPortal(
        <div className="folio-dialog-overlay" style={{ zIndex: 20000 }} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <div className="folio-dialog data-dialog" role="dialog" aria-modal="true" aria-label={title}>
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">{title}</h2>
                    <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={onClose}>
                        <MdiIcon path={mdiClose} size={22} />
                    </button>
                </div>
                <div className="folio-dialog__body">
                    <div className="folio-dialog__content flex flex-col gap-3">
                        {kind === 'tag' && (
                            <label className="widget-setting-field">
                                <span>Filter Mode</span>
                                <select
                                    className="folio-select"
                                    value={tagType}
                                    onChange={(event) => onTagTypeChange?.(Number(event.target.value))}
                                >
                                    {TAG_FILTER_TYPES.map((item) => (
                                        <option key={item.value} value={item.value}>{item.label}</option>
                                    ))}
                                </select>
                            </label>
                        )}

                        <label className="widget-setting-field">
                            <span>Search</span>
                            <input className="folio-input" value={search} placeholder="Find an item" onChange={(event) => setSearch(event.target.value)} />
                        </label>

                        <div className="max-h-[min(50vh,420px)] overflow-y-auto rounded-[var(--ebk-radius-md)] border border-[rgba(var(--ebk-border),0.12)]">
                            {loading && <div className="p-4 text-center text-body-medium text-medium-emphasis">Loading…</div>}
                            {!loading && filtered.length === 0 && (
                                <div className="p-4 text-center text-body-medium text-medium-emphasis">No items found</div>
                            )}
                            {filtered.map((option) => (
                                <label key={option.id} className="flex cursor-pointer items-center gap-3 px-4 py-2 text-body-medium hover:bg-[rgba(var(--ebk-primary),0.06)]">
                                    <input type="checkbox" checked={selected.includes(option.id)} onChange={() => toggle(option.id)} />
                                    <span className="min-w-0 flex-1">{option.name}</span>
                                    <span className="text-body-small text-medium-emphasis">{option.group}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="folio-dialog__footer">
                    <button type="button" className="folio-btn folio-btn--tonal" onClick={() => setSelected([])}>Clear</button>
                    <button type="button" className={cn('folio-btn folio-btn--primary ms-2')} onClick={() => onConfirm(selected)}>
                        Apply
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
}

export function WidgetAmountFilterField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    const [rawType, rawFirst, rawSecond] = value.split(':');
    const type = ['', 'gt', 'lt', 'eq', 'ne', 'bt', 'nb'].includes(rawType ?? '') ? rawType ?? '' : '';
    const needsFirst = type !== '';
    const needsSecond = type === 'bt' || type === 'nb';
    const first = Number(rawFirst ?? 0);
    const second = Number(rawSecond ?? (rawFirst ?? 0));

    const types = [
        { value: '', label: 'All' },
        { value: 'gt', label: 'Greater than' },
        { value: 'lt', label: 'Less than' },
        { value: 'eq', label: 'Equal to' },
        { value: 'ne', label: 'Not equal to' },
        { value: 'bt', label: 'Between' },
        { value: 'nb', label: 'Not between' },
    ];

    function update(nextType: string, nextFirst = first, nextSecond = second): void {
        if (!nextType) {
            onChange('');
            return;
        }
        if (nextType === 'bt' || nextType === 'nb') {
            onChange(`${nextType}:${Number.isFinite(nextFirst) ? nextFirst : 0}:${Number.isFinite(nextSecond) ? nextSecond : 0}`);
            return;
        }
        onChange(`${nextType}:${Number.isFinite(nextFirst) ? nextFirst : 0}`);
    }

    return (
        <div className="flex flex-wrap items-center gap-2">
            <select className="folio-select" value={type} onChange={(event) => update(event.target.value)}>
                {types.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            {needsFirst && (
                <input
                    aria-label={needsSecond ? 'Minimum amount' : 'Amount'}
                    className="folio-input w-28"
                    type="number"
                    value={Number.isFinite(first) ? first : 0}
                    onChange={(event) => update(type, Number(event.target.value), second)}
                />
            )}
            {needsSecond && (
                <input
                    aria-label="Maximum amount"
                    className="folio-input w-28"
                    type="number"
                    value={Number.isFinite(second) ? second : 0}
                    onChange={(event) => update(type, first, Number(event.target.value))}
                />
            )}
        </div>
    );
}
