import { useMemo } from 'react';
import { mdiCalendarMonthOutline } from '@mdi/js';
import { cn } from '@/shared/lib/utils';
import { TODAY, buildCalendarDailyAmounts } from '../demo-data';
import { WidgetCard } from './widget-card';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CALENDAR_CELLS = 42;

interface CalendarCell {
    key: string;
    day: number;
    muted: boolean;
    today: boolean;
    income: boolean;
    expense: boolean;
}

export function TransactionCalendarWidget() {
    const cells = useMemo<CalendarCell[]>(() => {
        const year = TODAY.getFullYear();
        const month = TODAY.getMonth();
        const firstOffset = (new Date(year, month, 1).getDay() + 6) % 7;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const previousMonthDays = new Date(year, month, 0).getDate();
        const amounts = buildCalendarDailyAmounts();
        const list: CalendarCell[] = [];

        for (let index = 0; index < CALENDAR_CELLS; index++) {
            const dayNumber = index - firstOffset + 1;
            const inMonth = dayNumber >= 1 && dayNumber <= daysInMonth;
            const amount = inMonth ? amounts[dayNumber] : undefined;

            list.push({
                key: `${year}-${month}-${index}`,
                day: inMonth
                    ? dayNumber
                    : dayNumber < 1
                        ? previousMonthDays + dayNumber
                        : dayNumber - daysInMonth,
                muted: !inMonth,
                today: inMonth && dayNumber === TODAY.getDate(),
                income: !!amount && amount.income > 0,
                expense: !!amount && amount.expense > 0,
            });
        }

        return list;
    }, []);

    return (
        <WidgetCard title="Transaction Calendar" icon={mdiCalendarMonthOutline} className="overview-widget--flush-body">
            <div className="folio-calendar">
                <div className="folio-calendar__weekdays">
                    {WEEKDAYS.map((weekday) => <span key={weekday}>{weekday}</span>)}
                </div>
                <div className="folio-calendar__grid">
                    {cells.map((cell) => (
                        <button
                            key={cell.key}
                            type="button"
                            className={cn(
                                'folio-calendar__cell',
                                cell.muted && 'folio-calendar__cell--muted',
                                cell.today && 'folio-calendar__cell--today',
                            )}
                        >
                            <span>{cell.day}</span>
                            <span className="folio-calendar__dots">
                                {cell.income && <span className="folio-calendar__dot bg-income" />}
                                {cell.expense && <span className="folio-calendar__dot bg-expense" />}
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        </WidgetCard>
    );
}
