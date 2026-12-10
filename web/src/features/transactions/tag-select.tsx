import { useMemo, useState } from 'react';
import { mdiCheck, mdiMagnify, mdiPlus, mdiPound } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { cn } from '@/shared/lib/utils';
import { addTag } from '@/api/tags';
import type { TransactionTagInfoResponse } from '@/api/types';
import { NormalizedText } from '@/core/text';

interface TagSelectProps {
    value: string[];
    tags: TransactionTagInfoResponse[];
    onChange: (ids: string[]) => void;
    /** Keep the parent tag list in sync when a tag is created inline. */
    onTagAdded?: (tag: TransactionTagInfoResponse) => void;
    disabled?: boolean;
    allowAddNew?: boolean;
}

/**
 * Desktop tag picker. The mobile app uses the full-width selection sheet; on
 * desktop the tags stay inside the transaction form as a compact popover,
 * matching the account/category pickers instead of covering the whole window.
 */
export function TagSelect({
    value,
    tags,
    onChange,
    onTagAdded,
    disabled = false,
    allowAddNew = true,
}: TagSelectProps) {
    const [filter, setFilter] = useState('');
    const [saving, setSaving] = useState(false);

    const normalizedFilter = NormalizedText.normalizeForSearch(filter ?? '');
    const filtered = useMemo(
        () => tags.filter((tag) => (
            !normalizedFilter || NormalizedText.normalizeForSearch(tag.name).indexOf(normalizedFilter) >= 0
        )),
        [tags, normalizedFilter],
    );

    const trimmedFilter = filter.trim();
    const hasExactMatch = tags.some(
        (tag) => NormalizedText.normalizeForSearch(tag.name) === normalizedFilter,
    );
    const canCreate = allowAddNew
        && !disabled
        && !saving
        && trimmedFilter.length > 0
        && !hasExactMatch;

    const selectedNames = value.map((id) => tags.find((tag) => tag.id === id)?.name ?? id);

    function toggleTag(id: string): void {
        onChange(
            value.includes(id)
                ? value.filter((item) => item !== id)
                : [...value, id],
        );
    }

    async function createTag(): Promise<void> {
        if (!canCreate) {
            return;
        }
        setSaving(true);
        try {
            const tag = await addTag({ name: trimmedFilter, groupId: '0' });
            if (!tag?.id) {
                return;
            }
            onTagAdded?.(tag);
            onChange(value.includes(tag.id) ? value : [...value, tag.id]);
            setFilter('');
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to add the tag');
        } finally {
            setSaving(false);
        }
    }

    function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
        if (event.key !== 'Enter') {
            return;
        }
        event.preventDefault();
        const first = filtered[0];
        if (first && !first.hidden) {
            if (!value.includes(first.id)) {
                toggleTag(first.id);
            }
            return;
        }
        void createTag();
    }

    return (
        <Menu
            portal
            matchTriggerWidth
            className="w-full"
            panelClassName="folio-choice-picker__panel folio-tag-picker__panel"
            trigger={({ open, toggle }) => (
                <button
                    type="button"
                    className="folio-select folio-select--button w-full"
                    aria-label="Tags"
                    aria-haspopup="listbox"
                    aria-expanded={open}
                    disabled={disabled}
                    onClick={() => {
                        setFilter('');
                        toggle();
                    }}
                >
                    {selectedNames.length ? (
                        <span className="flex min-w-0 items-center gap-2">
                            <MdiIcon path={mdiPound} size={16} />
                            <span className="text-truncate">{selectedNames.join(', ')}</span>
                        </span>
                    ) : (
                        <span className="text-medium-emphasis">None</span>
                    )}
                </button>
            )}
        >
            {() => (
                <div className="folio-category-picker folio-tag-picker">
                    <label className="folio-category-picker__search">
                        <MdiIcon path={mdiMagnify} size={18} />
                        <input
                            data-menu-autofocus
                            type="text"
                            inputMode="search"
                            autoComplete="off"
                            placeholder="Find tag"
                            value={filter}
                            onChange={(event) => setFilter(event.target.value)}
                            onKeyDown={handleSearchKeyDown}
                        />
                    </label>

                    <div className="folio-category-picker__columns folio-category-picker__columns--single">
                        <div
                            className="folio-category-picker__column"
                            role="listbox"
                            aria-multiselectable="true"
                            aria-label="Tags"
                        >
                            {filtered.length === 0 && !canCreate && (
                                <div className="folio-category-picker__empty">No available tag</div>
                            )}

                            {filtered.map((tag) => {
                                const checked = value.includes(tag.id);
                                return (
                                    <button
                                        key={tag.id}
                                        type="button"
                                        role="option"
                                        aria-selected={checked}
                                        className={cn(
                                            'folio-category-picker__item',
                                            checked && 'folio-category-picker__item--active',
                                        )}
                                        disabled={tag.hidden && !checked}
                                        onClick={() => toggleTag(tag.id)}
                                    >
                                        <MdiIcon path={mdiPound} size={16} />
                                        <span className="min-w-0 text-truncate">{tag.name}</span>
                                        {checked && <MdiIcon className="ms-auto" path={mdiCheck} size={16} />}
                                    </button>
                                );
                            })}

                            {canCreate && (
                                <button
                                    type="button"
                                    className="folio-category-picker__item folio-tag-picker__add"
                                    disabled={saving}
                                    onClick={() => void createTag()}
                                >
                                    <MdiIcon path={mdiPlus} size={16} />
                                    <span className="min-w-0 text-truncate">Add “{trimmedFilter}”</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {value.length > 0 && (
                        <button
                            type="button"
                            className="folio-tag-picker__clear"
                            onClick={() => onChange([])}
                        >
                            Clear selection
                        </button>
                    )}
                </div>
            )}
        </Menu>
    );
}
