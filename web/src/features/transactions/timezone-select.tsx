import { useMemo, useState } from 'react';
import { mdiMagnify } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import { ALL_TIMEZONES, timezoneLabel, type TimezoneInfo } from '@/lib/timezones';

interface TimeZoneSelectProps {
    value: string;
    onChange: (timezoneName: string) => void;
    unixSeconds: number;
    disabled?: boolean;
}

const SYSTEM_TIMEZONE: TimezoneInfo = {
    displayName: 'System Default',
    timezoneName: '',
};

export function TimeZoneSelect({ value, onChange, unixSeconds, disabled = false }: TimeZoneSelectProps) {
    const [filter, setFilter] = useState('');

    const options = useMemo<TimezoneInfo[]>(() => {
        if (!value || ALL_TIMEZONES.some((item) => item.timezoneName === value)) {
            return [SYSTEM_TIMEZONE, ...ALL_TIMEZONES];
        }

        return [SYSTEM_TIMEZONE, { displayName: value, timezoneName: value }, ...ALL_TIMEZONES];
    }, [value]);

    const normalizedFilter = filter.trim().toLowerCase();
    const filtered = useMemo(() => options.filter((option) => (
        !normalizedFilter || timezoneLabel(option, unixSeconds).toLowerCase().includes(normalizedFilter)
    )), [options, normalizedFilter, unixSeconds]);

    const selected = options.find((option) => option.timezoneName === value) ?? SYSTEM_TIMEZONE;
    const selectedLabel = timezoneLabel(selected, unixSeconds);

    return (
        <Menu
            portal
            matchTriggerWidth
            className="w-full"
            panelClassName="folio-timezone-picker__panel"
            trigger={({ toggle }) => (
                <button
                    type="button"
                    className="folio-select folio-select--button"
                    disabled={disabled}
                    aria-label="Transaction Timezone"
                    onClick={() => {
                        setFilter('');
                        toggle();
                    }}
                >
                    <span className="text-truncate">{selectedLabel}</span>
                </button>
            )}
        >
            {(close) => (
                <div className="folio-timezone-picker">
                    <label className="folio-timezone-picker__search">
                        <MdiIcon path={mdiMagnify} size={18} />
                        <input
                            type="text"
                            placeholder="Find timezone"
                            value={filter}
                            onChange={(event) => setFilter(event.target.value)}
                        />
                    </label>
                    <div className="folio-timezone-picker__list" role="listbox" aria-label="Timezones">
                        {filtered.map((option) => (
                            <button
                                key={option.timezoneName || 'system-default'}
                                type="button"
                                className={cn(
                                    'folio-timezone-picker__item',
                                    option.timezoneName === value && 'folio-timezone-picker__item--active',
                                )}
                                onClick={() => {
                                    onChange(option.timezoneName);
                                    close();
                                }}
                            >
                                {timezoneLabel(option, unixSeconds)}
                            </button>
                        ))}
                        {filtered.length === 0 && (
                            <div className="folio-account-picker__empty">No results</div>
                        )}
                    </div>
                </div>
            )}
        </Menu>
    );
}
