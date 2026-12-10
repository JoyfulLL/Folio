import { useMemo } from 'react';
import { Link } from 'react-router';
import { mdiCalendarMonthOutline } from '@mdi/js';
import { cn } from '@/shared/lib/utils';
import { formatMoney, getDefaultCurrency } from '@/shared/lib/money';
import { TODAY, useCalendarDailyAmounts } from '../overview-data';
import { WidgetCard } from './widget-card';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CALENDAR_CELLS = 42;

interface CalendarCell {
    key: string;
    day: number;
    muted: boolean;
    today: boolean;
    income: number;
    expense: number;
    to: string;
}

function pad(value: number): string {
    return String(value).padStart(2, '0');
}

export function TransactionCalendarWidget() {
    const { data: dailyAmounts } = useCalendarDailyAmounts();
    const currency = getDefaultCurrency();

    const cells = useMemo<CalendarCell[]>(() => {
        const year = TODAY.getFullYear();
        const month = TODAY.getMonth();
        const firstOffset = (new Date(year, month, 1).getDay() + 6) % 7;
        const amounts = dailyAmounts ?? {};
        const list: CalendarCell[] = [];

        for (let index = 0; index < CALENDAR_CELLS; index++) {
            const dayNumber = index - firstOffset + 1;
            const date = new Date(year, month, dayNumber);
            const inMonth = date.getMonth() === month;
            const amount = inMonth ? amounts[date.getDate()] : undefined;
            const nextDay = new Date(year, month, dayNumber + 1);
            const minTime = Math.floor(date.getTime() / 1000);
            const maxTime = Math.floor(nextDay.getTime() / 1000) - 1;

            list.push({
                key: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
                day: date.getDate(),
                muted: !inMonth,
                today: inMonth && date.getDate() === TODAY.getDate(),
                income: amount?.income ?? 0,
                expense: amount?.expense ?? 0,
                to: `/transaction/list?minTime=${minTime}&maxTime=${maxTime}`,
            });
        }

        return list;
    }, [dailyAmounts]);

    return (
        <WidgetCard title="Transaction Calendar" icon={mdiCalendarMonthOutline} className="overview-widget--flush-body">
            <div className="folio-calendar">
                <div className="folio-calendar__weekdays">
                    {WEEKDAYS.map((weekday) => <span key={weekday}>{weekday}</span>)}
                </div>
                <div className="folio-calendar__grid">
                    {cells.map((cell) => (
                        <Link
                            key={cell.key}
                            to={cell.to}
                            className={cn(
                                'folio-calendar__cell',
                                cell.muted && 'folio-calendar__cell--muted',
                                cell.today && 'folio-calendar__cell--today',
                            )}
                        >
                            <span className="folio-calendar__date">{cell.day}</span>
                            {(cell.income > 0 || cell.expense > 0) && (
                                <span className="folio-calendar__amounts">
                                    {cell.income > 0 && (
                                        <span className="folio-calendar__amount text-income">{formatMoney(cell.income, currency)}</span>
                                    )}
                                    {cell.expense > 0 && (
                                        <span className="folio-calendar__amount text-expense">{formatMoney(cell.expense, currency)}</span>
                                    )}
                                </span>
                            )}
                        </Link>
                    ))}
                </div>
            </div>
        </WidgetCard>
    );
}
