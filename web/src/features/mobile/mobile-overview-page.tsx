import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { mdiEyeOffOutline, mdiEyeOutline } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { centsToNumber, formatMoney } from '@/shared/lib/money';
import { TODAY, useCalendarDailyAmounts, useMonthOverview } from '@/features/overview/overview-data';
import { useMobileSettings } from '@/features/mobile/mobile-settings-detail-pages';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface CalendarCell {
    day: number;
    key: string;
    selected: boolean;
    income: number;
    expense: number;
    to: string;
}

function maskAmount(): string {
    return '¥ ****';
}

function formatCalendarAmount(amount: number): string {
    return new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 0,
    }).format(Math.abs(centsToNumber(amount)));
}

export function MobileOverviewPage() {
    const navigate = useNavigate();
    const [mobileSettings, updateMobileSettings] = useMobileSettings();
    const showAmount = mobileSettings.showAmountInHomePage;
    const [selectedDay, setSelectedDay] = useState(TODAY.getDate());
    const { data: month } = useMonthOverview();
    const { data: dailyAmounts } = useCalendarDailyAmounts();

    const cells = useMemo<CalendarCell[]>(() => {
        const year = TODAY.getFullYear();
        const monthIndex = TODAY.getMonth();
        const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
        const leadingBlanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
        const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;
        const result: CalendarCell[] = [];

        for (let index = 0; index < totalCells; index++) {
            const day = index - leadingBlanks + 1;

            if (day < 1 || day > daysInMonth) {
                result.push({
                    day: 0,
                    key: `blank-${index}`,
                    selected: false,
                    income: 0,
                    expense: 0,
                    to: '',
                });
                continue;
            }

            const start = new Date(year, monthIndex, day);
            const end = new Date(year, monthIndex, day + 1);
            const amounts = dailyAmounts?.[day];

            result.push({
                day,
                key: `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
                selected: day === selectedDay,
                income: amounts?.income ?? 0,
                expense: amounts?.expense ?? 0,
                to: `/transaction/list?minTime=${Math.floor(start.getTime() / 1000)}&maxTime=${Math.floor(end.getTime() / 1000) - 1}`,
            });
        }

        return result;
    }, [dailyAmounts, selectedDay]);

    return (
        <div className="mobile-home-overview">
            <div
                className="mobile-home-summary"
                role="button"
                tabIndex={0}
                aria-label="Open accounts"
                onClick={() => navigate('/account/list')}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        navigate('/account/list');
                    }
                }}
            >
                <span className="mobile-home-summary__heading">
                    <span>{TODAY.getMonth() + 1}月</span>
                    <span>·</span>
                    <span>Expense</span>
                </span>
                <span className="mobile-home-summary__amount-row">
                    <span className="mobile-home-summary__amount">
                        {showAmount ? formatMoney(month?.expense ?? 0) : maskAmount()}
                    </span>
                    <button
                        type="button"
                        className="mobile-home-summary__eye"
                        aria-label={showAmount ? 'Hide Amount' : 'Show Amount'}
                        onClick={(event) => {
                            event.stopPropagation();
                            updateMobileSettings({ showAmountInHomePage: !showAmount });
                        }}
                    >
                        <MdiIcon path={showAmount ? mdiEyeOffOutline : mdiEyeOutline} size={22} />
                    </button>
                </span>
                <span className="mobile-home-summary__footer">
                    <span>Monthly income</span>
                    <span>{showAmount ? formatMoney(month?.income ?? 0) : maskAmount()}</span>
                </span>
            </div>

            <section className="mobile-home-calendar" aria-label="Transaction calendar">
                <div className="mobile-home-calendar__weekdays">
                    {WEEKDAYS.map((weekday) => <span key={weekday}>{weekday}</span>)}
                </div>
                <div className="mobile-home-calendar__grid">
                    {cells.map((cell) => (
                        <button
                            key={cell.key}
                            type="button"
                            className={cn(
                                'mobile-home-calendar__cell',
                                cell.day === 0 && 'mobile-home-calendar__cell--blank',
                                cell.selected && 'mobile-home-calendar__cell--selected',
                            )}
                            disabled={cell.day === 0}
                            onClick={() => {
                                setSelectedDay(cell.day);
                                navigate(cell.to);
                            }}
                        >
                            <span className="mobile-home-calendar__day">{cell.day || ''}</span>
                            {showAmount ? (
                                <span className="mobile-home-calendar__amounts">
                                    {cell.income > 0 && (
                                        <span className="mobile-home-calendar__amount text-income">+{formatCalendarAmount(cell.income)}</span>
                                    )}
                                    {cell.expense > 0 && (
                                        <span className="mobile-home-calendar__amount text-expense">-{formatCalendarAmount(cell.expense)}</span>
                                    )}
                                </span>
                            ) : (
                                <span className="mobile-home-calendar__dots">
                                    {cell.income > 0 && <i className="mobile-home-calendar__dot mobile-home-calendar__dot--income" />}
                                    {cell.expense > 0 && <i className="mobile-home-calendar__dot mobile-home-calendar__dot--expense" />}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </section>
        </div>
    );
}
