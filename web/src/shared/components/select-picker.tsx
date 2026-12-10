import { useMemo, useState } from 'react';
import { mdiMagnify } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';

export interface SelectPickerOption {
    value: string;
    label: string;
    disabled?: boolean;
}

interface SelectPickerProps {
    value: string;
    options: SelectPickerOption[];
    onChange: (value: string) => void;
    disabled?: boolean;
    placeholder?: string;
    ariaLabel?: string;
    searchPlaceholder?: string;
    className?: string;
}

/**
 * Generic popover select. It shares the search field, row and active styles of
 * the account/category pickers so settings and transaction forms look like the
 * same control family instead of mixing native selects with custom menus.
 */
export function SelectPicker({
    value,
    options,
    onChange,
    disabled = false,
    placeholder,
    ariaLabel,
    searchPlaceholder = 'Search',
    className,
}: SelectPickerProps) {
    const [filter, setFilter] = useState('');
    const selected = options.find((option) => option.value === value);
    const normalizedFilter = filter.trim().toLowerCase();
    // Short enum lists do not need a search box; long lists (currency,
    // timezone, language) do.
    const searchable = options.length > 6;
    const filtered = useMemo(
        () => options.filter((option) => (
            !normalizedFilter || option.label.toLowerCase().includes(normalizedFilter)
        )),
        [options, normalizedFilter],
    );

    return (
        <Menu
            portal
            matchTriggerWidth
            className={cn('w-full', className)}
            panelClassName="folio-choice-picker__panel"
            trigger={({ open, toggle }) => (
                <button
                    type="button"
                    className="folio-select folio-select--button"
                    disabled={disabled}
                    aria-label={ariaLabel}
                    aria-haspopup="listbox"
                    aria-expanded={open}
                    onClick={() => {
                        setFilter('');
                        toggle();
                    }}
                >
                    <span className={cn('text-truncate', !selected && 'text-medium-emphasis')}>
                        {selected?.label ?? placeholder ?? 'Select'}
                    </span>
                </button>
            )}
        >
            {(close) => (
                <div className="folio-category-picker">
                    {searchable && (
                        <label className="folio-category-picker__search">
                            <MdiIcon path={mdiMagnify} size={18} />
                            <input
                                type="text"
                                autoComplete="off"
                                placeholder={searchPlaceholder}
                                value={filter}
                                onChange={(event) => setFilter(event.target.value)}
                            />
                        </label>
                    )}

                    {filtered.length === 0 ? (
                        <div className="folio-category-picker__empty">No results</div>
                    ) : (
                        <div className="folio-category-picker__columns folio-category-picker__columns--single">
                            <div className="folio-category-picker__column" role="listbox" aria-label={ariaLabel}>
                                {filtered.map((option) => (
                                    <button
                                        key={option.value || '__empty'}
                                        type="button"
                                        className={cn(
                                            'folio-category-picker__item',
                                            option.value === value && 'folio-category-picker__item--active',
                                        )}
                                        disabled={option.disabled}
                                        onClick={() => {
                                            onChange(option.value);
                                            close();
                                        }}
                                    >
                                        <span className="min-w-0 text-truncate">{option.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </Menu>
    );
}
