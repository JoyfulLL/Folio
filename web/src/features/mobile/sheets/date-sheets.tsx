import { useEffect, useState } from 'react';
import type { TextualYearMonth, TextualYearMonthDay, Year0BasedMonth } from '@/core/datetime';
import {
    getGregorianCalendarYearAndMonthFromLocalDate,
    getLocalDateFromYearDashMonthDashDay,
    getYear0BasedMonthObjectFromString,
    getYear0BasedMonthObjectFromUnixTime,
    getYearMonthStringFromYear0BasedMonthObject,
    getThisMonthFirstUnixTime,
} from '@/lib/datetime';
import { t, formatRange } from '@/locales/t';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import {
    MobileSheet,
    SheetButton,
    SheetConfirmButton,
    SheetLink,
    SheetPageContent,
    SheetTitle,
    SheetToolbar,
} from './mobile-sheet';
import { DateCalendar, MonthCalendar } from './calendar-picker';

/* ------------------------------------------------------------------ */
/* DateSelectionSheet                                                  */
/* ------------------------------------------------------------------ */

export interface DateSelectionSheetProps {
    show: boolean;
    onClose: () => void;
    value?: TextualYearMonthDay;
    onConfirm: (value: TextualYearMonthDay | '') => void;
}

export function DateSelectionSheet({ show, onClose, value, onConfirm }: DateSelectionSheetProps) {
    const [date, setDate] = useState<Date | null>(null);

    useEffect(() => {
        if (show) {
            setDate(value ? getLocalDateFromYearDashMonthDashDay(value) : null);
        }
    }, [show, value]);

    function confirm(): void {
        onConfirm(date ? getGregorianCalendarYearAndMonthFromLocalDate(date) : '');
        onClose();
    }

    return (
        <MobileSheet show={show} onClose={onClose} className="date-selection-sheet" style={{ height: 'auto' }}>
            <SheetToolbar
                left={<SheetLink text={t('Clear')} onClick={() => { setDate(null); onConfirm(''); onClose(); }} />}
                right={<SheetConfirmButton onClick={confirm} />}
            />
            <SheetPageContent className="margin-top">
                <DateCalendar value={date} onChange={(next) => setDate(next as Date)} />
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* MonthSelectionSheet                                                 */
/* ------------------------------------------------------------------ */

export interface MonthSelectionSheetProps {
    show: boolean;
    onClose: () => void;
    value?: Year0BasedMonth;
    title?: string;
    hint?: string;
    children?: React.ReactNode;
    onConfirm: (value: Year0BasedMonth) => void;
}

export function MonthSelectionSheet({ show, onClose, value, title, hint, children, onConfirm }: MonthSelectionSheetProps) {
    const [month, setMonth] = useState<Year0BasedMonth>(() => getYear0BasedMonthObjectFromUnixTime(getThisMonthFirstUnixTime()));

    useEffect(() => {
        if (show && value) {
            setMonth(value);
        }
    }, [show, value]);

    function confirm(): void {
        if (month.year <= 0 || month.month0base < 0) {
            showSnackbarMessage(t('Date is too early'));
            return;
        }
        onConfirm(month);
    }

    return (
        <MobileSheet show={show} onClose={onClose} className="month-selection-sheet" style={{ height: 'auto' }}>
            <SheetPageContent>
                <div className="sheet-padding">
                    <div className="display-flex justify-content-space-between align-items-center">
                        {title && <SheetTitle>{title}</SheetTitle>}
                    </div>
                    {hint && <p className="sheet-hint">{hint}</p>}
                    {children}
                    <MonthCalendar value={month} onChange={(next) => setMonth(next as Year0BasedMonth)} className="sheet-gap-top" />
                    <SheetButton large fill text={t('Apply')} disabled={!month} onClick={confirm} className="sheet-gap-top" />
                    <div className="sheet-cancel-row">
                        <SheetLink text={t('Cancel')} onClick={onClose} />
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* DateRangeSelectionSheet                                             */
/* ------------------------------------------------------------------ */

export interface DateRangeSelectionSheetProps {
    show: boolean;
    onClose: () => void;
    minTime?: number;
    maxTime?: number;
    title?: string;
    hint?: string;
    children?: React.ReactNode;
    firstDayOfWeek?: number;
    fiscalYearStart?: number;
    onConfirm: (minUnixTime: number, maxUnixTime: number) => void;
}

function unixToLocalDate(unixTime: number): Date {
    return new Date(unixTime * 1000);
}

function localDateToUnix(date: Date): number {
    return Math.floor(new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds()).getTime() / 1000);
}

function buildPresetRanges(firstDayOfWeek: number): Array<{ label: string; value: Date[] }> {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - ((today.getDay() - firstDayOfWeek + 7) % 7));

    const presets: Array<{ label: string; value: Date[] }> = [
        { label: t('Today'), value: [today, new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)] },
        { label: t('Last 7 Days'), value: [new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6), new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)] },
        { label: t('Last 30 Days'), value: [new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29), new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)] },
        { label: t('This Week'), value: [startOfWeek, new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)] },
        { label: t('This Month'), value: [new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)] },
        { label: t('This Year'), value: [new Date(now.getFullYear(), 0, 1), new Date(now.getFullYear(), 11, 31, 23, 59, 59)] },
        { label: t('Last Year'), value: [new Date(now.getFullYear() - 1, 0, 1), new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59)] },
    ];
    return presets;
}

export function DateRangeSelectionSheet({
    show,
    onClose,
    minTime,
    maxTime,
    title,
    hint,
    children,
    firstDayOfWeek = 1,
    onConfirm,
}: DateRangeSelectionSheetProps) {
    const [range, setRange] = useState<Date[]>(() => [new Date(), new Date()]);

    useEffect(() => {
        if (show) {
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const begin = minTime ? unixToLocalDate(minTime) : today;
            const end = maxTime ? unixToLocalDate(maxTime) : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
            setRange([begin, end]);
        }
    }, [show, minTime, maxTime]);

    const [begin, end] = range;

    function confirm(): void {
        if (!begin || !end) {
            return;
        }
        try {
            const minUnixTime = localDateToUnix(begin);
            const maxUnixTime = localDateToUnix(end);
            if (minUnixTime < 0 || maxUnixTime < 0) {
                throw new Error(t('Date is too early'));
            }
            onConfirm(minUnixTime, maxUnixTime);
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : String(error));
        }
    }

    return (
        <MobileSheet show={show} onClose={onClose} style={{ height: 'auto' }}>
            <SheetPageContent>
                <div className="sheet-padding">
                    {title && <SheetTitle>{title}</SheetTitle>}
                    {hint && <p className="sheet-hint">{hint}</p>}
                    {begin && end && <p className="sheet-hint">{formatRange(formatDate(begin), formatDate(end))}</p>}
                    {children}
                    <DateCalendar
                        value={range}
                        onChange={(next) => setRange(next as Date[])}
                        firstDayOfWeek={firstDayOfWeek}
                        presets={buildPresetRanges(firstDayOfWeek)}
                    />
                    <SheetButton large fill text={t('Apply')} disabled={!begin || !end} onClick={confirm} />
                    <div className="sheet-cancel-row">
                        <SheetLink text={t('Cancel')} onClick={onClose} />
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* MonthRangeSelectionSheet                                            */
/* ------------------------------------------------------------------ */

export interface MonthRangeSelectionSheetProps {
    show: boolean;
    onClose: () => void;
    minTime?: TextualYearMonth;
    maxTime?: TextualYearMonth;
    title?: string;
    hint?: string;
    children?: React.ReactNode;
    onConfirm: (minYearMonth: TextualYearMonth | '', maxYearMonth: TextualYearMonth | '') => void;
}

export function MonthRangeSelectionSheet({
    show,
    onClose,
    minTime,
    maxTime,
    title,
    hint,
    children,
    onConfirm,
}: MonthRangeSelectionSheetProps) {
    const now = new Date();
    const [range, setRange] = useState<Year0BasedMonth[]>(() => [
        getYear0BasedMonthObjectFromUnixTime(new Date(now.getFullYear(), 0, 1).getTime() / 1000),
        getYear0BasedMonthObjectFromUnixTime(now.getTime() / 1000),
    ]);

    useEffect(() => {
        if (!show) {
            return;
        }
        const next: Year0BasedMonth[] = [...range];
        const min = minTime ? getYear0BasedMonthObjectFromString(minTime) : null;
        const max = maxTime ? getYear0BasedMonthObjectFromString(maxTime) : null;
        if (min) next[0] = min;
        if (max) next[1] = max;
        setRange(next);
    }, [show, minTime, maxTime]);

    const [begin, end] = range;

    function confirm(): void {
        if (!begin || !end) {
            return;
        }
        try {
            if (begin.year <= 0 || begin.month0base < 0 || end.year <= 0 || end.month0base < 0) {
                throw new Error(t('Date is too early'));
            }
            onConfirm(
                getYearMonthStringFromYear0BasedMonthObject(begin),
                getYearMonthStringFromYear0BasedMonthObject(end),
            );
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : String(error));
        }
    }

    return (
        <MobileSheet show={show} onClose={onClose} className="month-range-selection-sheet" style={{ height: 'auto' }}>
            <SheetPageContent>
                <div className="sheet-padding">
                    {title && <SheetTitle>{title}</SheetTitle>}
                    {hint && <p className="sheet-hint">{hint}</p>}
                    {begin && end && (
                        <p className="sheet-hint">
                            {formatRange(formatYearMonth(begin), formatYearMonth(end))}
                        </p>
                    )}
                    {children}
                    <MonthCalendar value={range} onChange={(next) => setRange(next as Year0BasedMonth[])} />
                    <SheetButton large fill text={t('Apply')} disabled={!begin || !end} onClick={confirm} />
                    <div className="sheet-cancel-row">
                        <SheetLink text={t('Cancel')} onClick={onClose} />
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}

function formatDate(date: Date): string {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatYearMonth(value: Year0BasedMonth): string {
    return `${value.year}-${pad(value.month0base + 1)}`;
}

function pad(value: number): string {
    return value.toString().padStart(2, '0');
}
