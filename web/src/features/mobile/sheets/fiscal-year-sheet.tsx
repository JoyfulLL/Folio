import { useEffect, useState } from 'react';
import { FiscalYearStart } from '@/core/fiscalyear';
import { t } from '@/locales/t';
import {
    MobileSheet,
    SheetConfirmButton,
    SheetLink,
    SheetPageContent,
    SheetToolbar,
} from './mobile-sheet';
import { DateCalendar } from './calendar-picker';

export interface FiscalYearStartSelectionSheetProps {
    show: boolean;
    onClose: () => void;
    value?: number;
    onConfirm: (value: number) => void;
    onReset?: () => number;
}

export function FiscalYearStartSelectionSheet({
    show,
    onClose,
    value,
    onConfirm,
    onReset,
}: FiscalYearStartSelectionSheetProps) {
    const [selected, setSelected] = useState<number>(() => FiscalYearStart.Default.value);

    useEffect(() => {
        if (!show) {
            return;
        }
        if (value !== undefined) {
            const fiscalYearStart = FiscalYearStart.valueOf(value);
            if (fiscalYearStart) {
                setSelected(fiscalYearStart.value);
            }
        }
    }, [show, value]);

    const fiscalYearStart = FiscalYearStart.valueOf(selected) ?? FiscalYearStart.Default;
    const monthDay = fiscalYearStart.toMonthDay();
    const thisYear = new Date().getFullYear();
    const selectedDate = new Date(thisYear, monthDay.month - 1, monthDay.day);

    function confirm(): void {
        onConfirm(selected);
        onClose();
    }

    function reset(): void {
        setSelected(onReset?.() ?? FiscalYearStart.Default.value);
    }

    return (
        <MobileSheet show={show} onClose={onClose} className="fiscal-year-start-selection-sheet" style={{ height: 'auto' }}>
            <SheetToolbar
                left={<SheetLink text={t('Reset')} onClick={reset} />}
                right={<SheetConfirmButton onClick={confirm} />}
            />
            <SheetPageContent className="margin-top">
                <DateCalendar
                    value={selectedDate}
                    onChange={(next) => {
                        const date = next as Date;
                        const parsed = FiscalYearStart.of(date.getMonth() + 1, date.getDate());
                        setSelected(parsed ? parsed.value : FiscalYearStart.Default.value);
                    }}
                    minDate={new Date(thisYear, 0, 1)}
                    maxDate={new Date(thisYear, 11, 31)}
                    disabledDates={(date) => date.getMonth() === 1 && date.getDate() === 29}
                />
            </SheetPageContent>
        </MobileSheet>
    );
}
