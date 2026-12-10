import { useMemo, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { t } from '@/locales/t';
import type { Year0BasedMonth } from '@/core/datetime';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/* ------------------------------------------------------------------ */
/* DateCalendar — single date / range                                  */
/* ------------------------------------------------------------------ */

export interface DateCalendarProps {
    value: Date | Date[] | null;
    onChange: (value: Date | Date[]) => void;
    firstDayOfWeek?: number; // 0 = Sunday, 1 = Monday (F7 / app WeekDayValue)
    minDate?: Date;
    maxDate?: Date;
    disabledDates?: (date: Date) => boolean;
    showTime?: boolean;
    presets?: Array<{ label: string; value: Date[] }>;
    className?: string;
}

export function DateCalendar({
    value,
    onChange,
    firstDayOfWeek = 1,
    minDate,
    maxDate,
    disabledDates,
    presets,
    className,
}: DateCalendarProps) {
    const initial = Array.isArray(value) ? value[0] : value;
    const [viewYear, setViewYear] = useState(() => (initial ?? new Date()).getFullYear());
    const [viewMonth, setViewMonth] = useState(() => (initial ?? new Date()).getMonth());
    const isRange = Array.isArray(value);

    const weekdays = useMemo(() => {
        const names = WEEKDAY_NAMES.map((name) => t(`datetime.${name}.min`));
        // WEEKDAY_NAMES starts on Monday; firstDayOfWeek uses 0 = Sunday, 1 = Monday.
        const offset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
        return names.slice(offset).concat(names.slice(0, offset));
    }, [firstDayOfWeek]);

    const cells = useMemo(() => {
        const first = new Date(viewYear, viewMonth, 1);
        const leading = (first.getDay() - firstDayOfWeek + 7) % 7;
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const result: Array<{ date: Date; inMonth: boolean }> = [];

        for (let i = 0; i < leading; i++) {
            result.push({ date: new Date(viewYear, viewMonth, 1 - leading + i), inMonth: false });
        }
        for (let day = 1; day <= daysInMonth; day++) {
            result.push({ date: new Date(viewYear, viewMonth, day), inMonth: true });
        }
        while (result.length < 42) {
            const last = result[result.length - 1]!.date;
            result.push({ date: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1), inMonth: false });
        }
        return result;
    }, [viewYear, viewMonth, firstDayOfWeek]);

    function isDisabled(date: Date): boolean {
        if (minDate && date.getTime() < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate()).getTime()) {
            return true;
        }
        if (maxDate && date.getTime() > new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate()).getTime()) {
            return true;
        }
        return disabledDates?.(date) ?? false;
    }

    function isSelected(date: Date): boolean {
        if (Array.isArray(value)) {
            return value.some((item) => item && sameDay(item, date));
        }
        return !!value && sameDay(value, date);
    }

    function inRange(date: Date): boolean {
        if (!Array.isArray(value) || value.length < 2 || !value[0] || !value[1]) {
            return false;
        }
        const time = date.getTime();
        const start = new Date(value[0].getFullYear(), value[0].getMonth(), value[0].getDate()).getTime();
        const end = new Date(value[1].getFullYear(), value[1].getMonth(), value[1].getDate()).getTime();
        return time > start && time < end;
    }

    function onDayClick(date: Date): void {
        if (isDisabled(date)) {
            return;
        }
        if (!isRange) {
            onChange(date);
            return;
        }
        const range = Array.isArray(value) ? [...value] : [];
        if (range.length < 2 || range[1]) {
            onChange([date, undefined as unknown as Date]);
        } else {
            const start = range[0]!;
            if (date.getTime() < start.getTime()) {
                onChange([date, start]);
            } else {
                onChange([start, date]);
            }
        }
    }

    function shiftMonth(delta: number): void {
        const next = new Date(viewYear, viewMonth + delta, 1);
        setViewYear(next.getFullYear());
        setViewMonth(next.getMonth());
    }

    return (
        <div className={cn('dp-calendar', className)}>
            {presets && presets.length > 0 && (
                <div className="dp-presets">
                    {presets.map((preset) => (
                        <button
                            key={preset.label}
                            type="button"
                            className="dp-preset"
                            onClick={() => {
                                onChange(preset.value);
                                const first = preset.value[0];
                                if (first) {
                                    setViewYear(first.getFullYear());
                                    setViewMonth(first.getMonth());
                                }
                            }}
                        >
                            {preset.label}
                        </button>
                    ))}
                </div>
            )}
            <div className="dp-header">
                <button type="button" className="dp-nav" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
                    <MdiIcon path={mdiChevronLeft} size={20} />
                </button>
                <select
                    className="dp-select"
                    value={viewMonth}
                    aria-label="Month"
                    onChange={(event) => setViewMonth(Number(event.target.value))}
                >
                    {MONTH_NAMES.map((name, index) => (
                        <option key={name} value={index}>{t(`datetime.${name}.long`)}</option>
                    ))}
                </select>
                <select
                    className="dp-select"
                    value={viewYear}
                    aria-label="Year"
                    onChange={(event) => setViewYear(Number(event.target.value))}
                >
                    {Array.from({ length: 21 }, (_, index) => viewYear + 10 - index).map((year) => (
                        <option key={year} value={year}>{year}</option>
                    ))}
                </select>
                <button type="button" className="dp-nav" aria-label="Next month" onClick={() => shiftMonth(1)}>
                    <MdiIcon path={mdiChevronRight} size={20} />
                </button>
            </div>
            <div className="dp-weekdays">
                {weekdays.map((name) => <span key={name}>{name}</span>)}
            </div>
            <div className="dp-grid">
                {cells.map(({ date, inMonth }, index) => (
                    <button
                        key={index}
                        type="button"
                        className={cn(
                            'dp-day',
                            !inMonth && 'dp-day--offset',
                            isSelected(date) && 'dp-day--selected',
                            inRange(date) && 'dp-day--in-range',
                            isDisabled(date) && 'dp-day--disabled',
                        )}
                        disabled={isDisabled(date)}
                        onClick={() => onDayClick(date)}
                    >
                        {date.getDate()}
                    </button>
                ))}
            </div>
        </div>
    );
}

function sameDay(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/* ------------------------------------------------------------------ */
/* MonthCalendar — single month / month range                          */
/* ------------------------------------------------------------------ */

export interface MonthCalendarProps {
    value: Year0BasedMonth | Year0BasedMonth[];
    onChange: (value: Year0BasedMonth | Year0BasedMonth[]) => void;
    className?: string;
}

export function MonthCalendar({ value, onChange, className }: MonthCalendarProps) {
    const first = Array.isArray(value) ? value[0] : value;
    const [viewYear, setViewYear] = useState(() => first?.year ?? new Date().getFullYear());
    const isRange = Array.isArray(value);

    function isSelected(month0base: number): boolean {
        if (Array.isArray(value)) {
            return value.some((item) => item.year === viewYear && item.month0base === month0base);
        }
        return value.year === viewYear && value.month0base === month0base;
    }

    function inRange(month0base: number): boolean {
        if (!Array.isArray(value) || value.length < 2) {
            return false;
        }
        const current = viewYear * 12 + month0base;
        const start = value[0].year * 12 + value[0].month0base;
        const end = value[1].year * 12 + value[1].month0base;
        return current > Math.min(start, end) && current < Math.max(start, end);
    }

    function onMonthClick(month0base: number): void {
        const next = { year: viewYear, month0base };
        if (!isRange) {
            onChange(next);
            return;
        }
        const range = Array.isArray(value) ? [...value] : [];
        if (range.length < 2 || range[1]) {
            onChange([next, undefined as unknown as Year0BasedMonth]);
        } else {
            const start = range[0];
            const startValue = start.year * 12 + start.month0base;
            const nextValue = next.year * 12 + next.month0base;
            onChange(nextValue < startValue ? [next, start] : [start, next]);
        }
    }

    return (
        <div className={cn('dp-month-calendar', className)}>
            <div className="dp-header">
                <button type="button" className="dp-nav" aria-label="Previous year" onClick={() => setViewYear((year) => year - 1)}>
                    <MdiIcon path={mdiChevronLeft} size={20} />
                </button>
                <span className="dp-month-year">{viewYear}</span>
                <button type="button" className="dp-nav" aria-label="Next year" onClick={() => setViewYear((year) => year + 1)}>
                    <MdiIcon path={mdiChevronRight} size={20} />
                </button>
            </div>
            <div className="dp-month-grid">
                {MONTH_NAMES.map((name, index) => (
                    <button
                        key={name}
                        type="button"
                        className={cn(
                            'dp-month',
                            isSelected(index) && 'dp-month--selected',
                            inRange(index) && 'dp-month--in-range',
                        )}
                        onClick={() => onMonthClick(index)}
                    >
                        {t(`datetime.${name}.short`)}
                    </button>
                ))}
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Time wheel — the three-column hour/minute/second picker             */
/* ------------------------------------------------------------------ */

export interface WheelColumnProps<T extends string> {
    items: T[];
    value: T;
    onChange: (value: T) => void;
    className?: string;
}

export function WheelColumn<T extends string>({ items, value, onChange, className }: WheelColumnProps<T>) {
    const index = Math.max(0, items.indexOf(value));
    return (
        <div className={cn('picker-column', className)}>
            <div className="picker-items" style={{ transform: `translateY(${-index * 36}px)` }}>
                {items.map((item, itemIndex) => (
                    <button
                        key={`${itemIndex}-${item}`}
                        type="button"
                        className={cn('picker-item', item === value && 'picker-item-selected')}
                        onClick={() => onChange(item)}
                    >
                        {item}
                    </button>
                ))}
            </div>
        </div>
    );
}
