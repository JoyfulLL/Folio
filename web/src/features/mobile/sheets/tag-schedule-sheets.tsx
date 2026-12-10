import { useEffect, useMemo, useState } from 'react';
import { addTag } from '@/api/tags';
import type { TransactionTagInfoResponse } from '@/api/types';
import type { TagGroupInfoResponse } from '@/api/tags';
import { ScheduledTemplateFrequencyType } from '@/core/template';
import { NormalizedText } from '@/core/text';
import { t } from '@/locales/t';
import { sortNumbersArray } from '@/lib/common';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import {
    MobileSheet,
    SheetButton,
    SheetCloseButton,
    SheetConfirmButton,
    SheetListItem,
    SheetList,
    SheetPageContent,
    SheetSearchbar,
    SheetToolbar,
} from './mobile-sheet';

/* ------------------------------------------------------------------ */
/* TransactionTagSelectionSheet                                        */
/* ------------------------------------------------------------------ */

export interface TransactionTagSelectionSheetProps {
    show: boolean;
    onClose: () => void;
    value: string[];
    onConfirm: (value: string[]) => void;
    tags: TransactionTagInfoResponse[];
    groups?: TagGroupInfoResponse[];
    enableFilter?: boolean;
    allowAddNewTag?: boolean;
    showSelectedOnTop?: boolean;
    defaultCurrency?: string;
    /** Let the parent add the tag to its own list so labels update immediately. */
    onTagAdded?: (tag: TransactionTagInfoResponse) => void;
}

export function TransactionTagSelectionSheet({
    show, onClose, value, onConfirm, tags, groups = [], enableFilter = true, allowAddNewTag = true, showSelectedOnTop, onTagAdded,
}: TransactionTagSelectionSheetProps) {
    const [selected, setSelected] = useState<string[]>(value);
    const [filter, setFilter] = useState('');
    const [newTag, setNewTag] = useState<{ name: string } | null>(null);
    // The tags prop comes from the parent's last fetch. Keep tags created inside
    // this sheet locally so the list updates without closing and reopening.
    const [createdTags, setCreatedTags] = useState<TransactionTagInfoResponse[]>([]);

    // Reset the draft whenever the sheet opens; MobileSheet keeps this
    // component mounted while hidden, so state would otherwise go stale.
    useEffect(() => {
        if (!show) {
            return;
        }
        setSelected(value);
        setFilter('');
        setNewTag(null);
        // `value` is read only when opening; do not reset while the user edits.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show]);

    const allTags = useMemo(() => {
        if (createdTags.length === 0) {
            return tags;
        }
        const existing = new Set(tags.map((tag) => tag.id));
        return [...tags, ...createdTags.filter((tag) => !existing.has(tag.id))];
    }, [tags, createdTags]);

    const normalizedFilter = NormalizedText.normalizeForSearch(filter ?? '');
    const filtered = useMemo(() => {
        const result = allTags.filter((tag) => {
            if (normalizedFilter && NormalizedText.normalizeForSearch(tag.name).indexOf(normalizedFilter) < 0) {
                return false;
            }
            return true;
        });
        if (showSelectedOnTop) {
            return [...result].sort((a, b) => {
                const aSelected = selected.includes(a.id) ? 0 : 1;
                const bSelected = selected.includes(b.id) ? 0 : 1;
                return aSelected - bSelected;
            });
        }
        return result;
    }, [allTags, normalizedFilter, selected, showSelectedOnTop]);

    const groupNameById = new Map(groups.map((group) => [group.id, group.name]));

    function toggleTag(id: string, checked: boolean): void {
        setSelected((current) => checked ? (current.includes(id) ? current : [...current, id]) : current.filter((item) => item !== id));
    }

    function save(): void {
        onConfirm(selected);
        onClose();
    }

    async function saveNewTag(): Promise<void> {
        const name = newTag?.name.trim() ?? '';
        if (!name) {
            showSnackbarMessage('Please input the tag name');
            return;
        }
        try {
            const tag = await addTag({ name, groupId: '0' });
            if (!tag?.id) {
                return;
            }
            // Add to both the local list and the parent's list so the new row
            // appears immediately; the parent also needs it to render the label
            // on the Tags field after the sheet closes.
            setCreatedTags((current) => current.some((item) => item.id === tag.id) ? current : [...current, tag]);
            onTagAdded?.(tag);
            setSelected((current) => current.includes(tag.id) ? current : [...current, tag.id]);
            setNewTag(null);
            setFilter('');
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to add the tag');
        }
    }

    const heightClass = filtered.length > 6
        ? 'tag-selection-huge-sheet'
        : filtered.length > 3 ? 'tag-selection-large-sheet' : 'tag-selection-default-sheet';

    return (
        <MobileSheet show={show} onClose={onClose} className={heightClass}>
            <SheetToolbar
                left={<SheetCloseButton onClick={onClose} />}
                center={enableFilter ? (
                    <SheetSearchbar value={filter} placeholder={t('Find tag')} onChange={setFilter} />
                ) : undefined}
                right={
                    filtered.length > 0
                        ? <SheetConfirmButton ariaLabel={t('Save')} onClick={save} />
                        : allowAddNewTag && !newTag
                            ? <SheetButton text="+" ariaLabel={t('Add')} onClick={() => setNewTag({ name: filter.trim() })} round fill />
                            : undefined
                }
            />
            <SheetPageContent className="margin-top">
                {filtered.length === 0 && !newTag && <SheetList><SheetListItem title={t('No available tag')} /></SheetList>}
                {(filtered.length > 0 || newTag) && (
                    <SheetList dividers className="tag-selection-list no-margin-top no-margin-bottom">
                        {filtered.map((tag) => {
                            const checked = selected.includes(tag.id);
                            return (
                                <SheetListItem
                                    key={tag.id}
                                    title={<span className="tag-selection-list-item">{tag.name}</span>}
                                    after={groupNameById.get(tag.groupId) ? <small>{groupNameById.get(tag.groupId)}</small> : undefined}
                                    checkbox
                                    checked={checked}
                                    selected={checked}
                                    disabled={tag.hidden && !checked}
                                    iconStart={<span className="transaction-tag-icon">#</span>}
                                    onClick={() => toggleTag(tag.id, !checked)}
                                />
                            );
                        })}
                        {allowAddNewTag && newTag && (
                            <SheetListItem
                                className="editing-list-item"
                                title={
                                    <input
                                        className="credential-input"
                                        placeholder={t('Tag Title')}
                                        value={newTag.name}
                                        onChange={(event) => setNewTag({ name: event.target.value })}
                                        onKeyDown={(event) => { if (event.key === 'Enter') void saveNewTag(); }}
                                    />
                                }
                                after={
                                    <span className="flex gap-1">
                                        <button type="button" className="f7-button f7-button--fill" aria-label={t('Save')} disabled={!newTag.name.trim()} onClick={() => void saveNewTag()}><span className="f7-button__icon">✓</span></button>
                                        <button type="button" className="f7-button" aria-label={t('Cancel')} onClick={() => setNewTag(null)}>✕</button>
                                    </span>
                                }
                            />
                        )}
                    </SheetList>
                )}
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* ScheduleFrequencySheet                                              */
/* ------------------------------------------------------------------ */

function getAvailableMonthDays(daysInMonth: number, lastDaysOfMonth: number): Array<{ type: number; displayName: string }> {
    const result: Array<{ type: number; displayName: string }> = [];
    for (let day = 1; day <= daysInMonth; day++) {
        result.push({ type: day, displayName: `${day}` });
    }
    for (let day = -lastDaysOfMonth; day < 0; day++) {
        result.push({ type: day, displayName: day === -1 ? t('Last day') : `${-day}` });
    }
    return result;
}

const FREQUENCY_TYPES = ScheduledTemplateFrequencyType.values();

const WEEKDAYS: Array<{ value: number; name: string }> = [
    { value: 0, name: 'datetime.Sunday.long' },
    { value: 1, name: 'datetime.Monday.long' },
    { value: 2, name: 'datetime.Tuesday.long' },
    { value: 3, name: 'datetime.Wednesday.long' },
    { value: 4, name: 'datetime.Thursday.long' },
    { value: 5, name: 'datetime.Friday.long' },
    { value: 6, name: 'datetime.Saturday.long' },
];

function parseFrequencyValues(value: string): number[] {
    if (!value) return [];
    return value.split(',').map((item) => Number.parseInt(item, 10)).filter((item) => Number.isFinite(item));
}

export interface ScheduleFrequencySheetProps {
    show: boolean;
    onClose: () => void;
    type: number;
    value: string;
    onConfirm: (type: number, value: string) => void;
    firstDayOfWeek?: number;
}

export function ScheduleFrequencySheet({
    show, onClose, type, value, onConfirm, firstDayOfWeek = 1,
}: ScheduleFrequencySheetProps) {
    const [currentType, setCurrentType] = useState(type);
    const [values, setValues] = useState<number[]>(() => parseFrequencyValues(value));

    function resetValuesForType(frequencyType: number): number[] {
        if (frequencyType === ScheduledTemplateFrequencyType.Daily.type) return [0];
        if (frequencyType === ScheduledTemplateFrequencyType.EveryNDays.type) return [1];
        if (frequencyType === ScheduledTemplateFrequencyType.Weekly.type) return [firstDayOfWeek];
        if (frequencyType === ScheduledTemplateFrequencyType.Monthly.type) return [1];
        if (frequencyType === ScheduledTemplateFrequencyType.Yearly.type) return [101];
        return [];
    }

    function changeType(frequencyType: number): void {
        if (currentType === frequencyType) return;
        setCurrentType(frequencyType);
        setValues(resetValuesForType(frequencyType));
    }

    function toggleValue(frequencyValue: number, single: boolean): void {
        setValues((current) => {
            if (current.includes(frequencyValue)) {
                return current.filter((item) => item !== frequencyValue);
            }
            return single ? [frequencyValue] : [...current, frequencyValue];
        });
    }

    function save(): void {
        onConfirm(currentType, sortNumbersArray(values).join(','));
        onClose();
    }

    const weekdays = useMemo(() => WEEKDAYS.slice(firstDayOfWeek).concat(WEEKDAYS.slice(0, firstDayOfWeek)), [firstDayOfWeek]);
    const monthDays = useMemo(() => getAvailableMonthDays(31, 3), []);
    const monthAndDays = useMemo(() => Array.from({ length: 12 }, (_, index) => ({
        value: (index + 1) * 100 + 1,
        label: t(`datetime.${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][index]!}.long`),
    })), []);

    function valueOptions(): Array<{ value: number; label: string }> {
        if (currentType === ScheduledTemplateFrequencyType.Disabled.type) return [{ value: 0, label: t('None') }];
        if (currentType === ScheduledTemplateFrequencyType.Daily.type) return [{ value: 0, label: t('Daily') }];
        if (currentType === ScheduledTemplateFrequencyType.EveryNDays.type) {
            return Array.from({ length: 30 }, (_, index) => ({ value: index + 1, label: `${index + 1}` }));
        }
        if (currentType === ScheduledTemplateFrequencyType.Weekly.type) {
            return weekdays.map((weekday) => ({ value: weekday.value, label: t(weekday.name) }));
        }
        if (currentType === ScheduledTemplateFrequencyType.Monthly.type) {
            return monthDays.map((day) => ({ value: day.type, label: day.displayName }));
        }
        if (currentType === ScheduledTemplateFrequencyType.Yearly.type) {
            return monthAndDays.map((day) => ({ value: day.value, label: day.label }));
        }
        return [];
    }

    const singleSelect = currentType === ScheduledTemplateFrequencyType.Disabled.type
        || currentType === ScheduledTemplateFrequencyType.Daily.type
        || currentType === ScheduledTemplateFrequencyType.EveryNDays.type;

    return (
        <MobileSheet show={show} onClose={onClose} style={{ height: 'auto' }}>
            <SheetToolbar
                left={<SheetCloseButton onClick={onClose} />}
                right={<SheetConfirmButton onClick={save} />}
            />
            <SheetPageContent className="margin-top">
                <div className="sheet-grid-2 sheet-padding">
                    <div className="sheet-list-scroll sheet-list-scroll--260">
                        <SheetList dividers className="no-margin-vertical">
                            {FREQUENCY_TYPES.map((frequencyType) => {
                                const active = currentType === frequencyType.type;
                                return (
                                    <SheetListItem
                                        key={frequencyType.type}
                                        title={t(frequencyType.name)}
                                        after={active ? <span>›</span> : undefined}
                                        selected={active}
                                        onClick={() => changeType(frequencyType.type)}
                                    />
                                );
                            })}
                        </SheetList>
                    </div>
                    <div className="sheet-list-scroll sheet-list-scroll--260">
                        <SheetList dividers className="no-margin-vertical">
                            {valueOptions().map((option) => {
                                const checked = values.includes(option.value);
                                return (
                                    <SheetListItem
                                        key={option.value}
                                        title={option.label}
                                        checkbox
                                        checked={checked}
                                        selected={checked}
                                        onClick={() => toggleValue(option.value, singleSelect)}
                                    />
                                );
                            })}
                        </SheetList>
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}
