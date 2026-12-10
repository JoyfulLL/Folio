import { useEffect, useMemo, useState } from 'react';
import { getCurrentUnixTime, getHourIn12HourFormat, getAMOrPM } from '@/lib/datetime';
import { t } from '@/locales/t';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { mdiCalendar, mdiClock, mdiCheck } from '@mdi/js';
import {
    MobileSheet,
    SheetButton,
    SheetLink,
    SheetPageContent,
    SheetToolbar,
} from './mobile-sheet';
import { DateCalendar, WheelColumn } from './calendar-picker';

export interface DateTimeSelectionSheetProps {
    show: boolean;
    onClose: () => void;
    value: number;
    timezoneUtcOffset: number;
    onConfirm: (value: number) => void;
    onClear?: () => void;
    initMode?: 'date' | 'time';
    clearable?: boolean;
    firstDayOfWeek?: number;
    is24Hour?: boolean;
}

function pad(value: number): string {
    return value.toString().padStart(2, '0');
}

function buildSequence(count: number, start: number, end: number, twoDigits: boolean, repeat: number): string[] {
    const result: string[] = [];
    for (let i = 0; i < repeat; i++) {
        for (let j = start; j <= end; j++) {
            result.push(twoDigits ? pad(j) : String(j));
        }
    }
    return result;
}

export function DateTimeSelectionSheet({
    show,
    onClose,
    value,
    timezoneUtcOffset,
    onConfirm,
    onClear,
    initMode = 'time',
    clearable,
    firstDayOfWeek = 1,
    is24Hour = true,
}: DateTimeSelectionSheetProps) {
    const [mode, setMode] = useState<'date' | 'time'>(initMode);
    const [dateTime, setDateTime] = useState<Date>(() => new Date((value || getCurrentUnixTime()) * 1000));
    const [meridiem, setMeridiem] = useState('AM');

    useEffect(() => {
        if (!show) return;
        setMode(initMode);
        const date = new Date((value || getCurrentUnixTime()) * 1000);
        setDateTime(date);
        setMeridiem(getAMOrPM(date.getHours()));
    }, [show]);

    const hourItems = useMemo(() => is24Hour ? buildSequence(1, 0, 23, true, 3) : buildSequence(1, 1, 12, false, 3), [is24Hour]);
    const minuteItems = useMemo(() => buildSequence(1, 0, 59, true, 3), []);
    const secondItems = useMemo(() => buildSequence(1, 0, 59, true, 3), []);
    const meridiemItems = ['AM', 'PM'];

    function currentHour(): string {
        const hour = is24Hour ? dateTime.getHours() : getHourIn12HourFormat(dateTime.getHours());
        return is24Hour ? pad(hour) : String(hour);
    }

    function applyTime(hour: string, minute: string, second: string, period: string): void {
        let h = Number.parseInt(hour, 10);
        if (!is24Hour) {
            if (period === 'PM' && h < 12) h += 12;
            if (period === 'AM' && h === 12) h = 0;
        }
        const next = new Date(dateTime);
        next.setHours(h, Number.parseInt(minute, 10), Number.parseInt(second, 10));
        setDateTime(next);
    }

    function confirm(): void {
        let unixTime = Math.floor(dateTime.getTime() / 1000);
        // Adjust by the difference between the target timezone offset and the browser's.
        const browserOffsetMinutes = -dateTime.getTimezoneOffset();
        unixTime += (timezoneUtcOffset * 60 - browserOffsetMinutes) * 60;
        if (unixTime < 0) {
            showSnackbarMessage(t('Date is too early'));
            return;
        }
        onConfirm(unixTime);
        onClose();
    }

    function setCurrentTime(): void {
        const now = new Date();
        setDateTime(now);
        setMeridiem(getAMOrPM(now.getHours()));
    }

    return (
        <MobileSheet show={show} onClose={onClose} className="date-time-selection-sheet" style={{ height: 'auto' }}>
            <SheetToolbar
                left={clearable
                    ? <SheetLink text={t('Clear')} onClick={() => { onClear?.(); onClose(); }} />
                    : <SheetLink text={t('Now')} onClick={setCurrentTime} />}
                right={
                    <>
                        <SheetLink
                            icon={mode === 'time' ? mdiCalendar : mdiClock}
                            ariaLabel={mode === 'time' ? t('Date') : t('Time')}
                            onClick={() => setMode((current) => current === 'time' ? 'date' : 'time')}
                        />
                        <SheetButton icon={mdiCheck} fill round ariaLabel={t('Apply')} onClick={confirm} />
                    </>
                }
            />
            <SheetPageContent className="margin-top">
                {mode === 'date' ? (
                    <DateCalendar
                        value={dateTime}
                        firstDayOfWeek={firstDayOfWeek}
                        onChange={(next) => {
                            const date = next as Date;
                            const updated = new Date(dateTime);
                            updated.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
                            setDateTime(updated);
                        }}
                    />
                ) : (
                    <div className="time-picker-container">
                        <div className="time-wheel">
                            {!is24Hour && (
                                <WheelColumn items={meridiemItems} value={meridiem} onChange={(next) => { setMeridiem(next); applyTime(currentHour(), pad(dateTime.getMinutes()), pad(dateTime.getSeconds()), next); }} />
                            )}
                            <WheelColumn items={hourItems} value={currentHour()} onChange={(next) => applyTime(next, pad(dateTime.getMinutes()), pad(dateTime.getSeconds()), meridiem)} />
                            <span className="time-wheel__divider">:</span>
                            <WheelColumn items={minuteItems} value={pad(dateTime.getMinutes())} onChange={(next) => applyTime(currentHour(), next, pad(dateTime.getSeconds()), meridiem)} />
                            <span className="time-wheel__divider">:</span>
                            <WheelColumn items={secondItems} value={pad(dateTime.getSeconds())} onChange={(next) => applyTime(currentHour(), pad(dateTime.getMinutes()), next, meridiem)} />
                        </div>
                    </div>
                )}
            </SheetPageContent>
        </MobileSheet>
    );
}
