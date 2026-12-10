import { mdiCalendarClockOutline } from '@mdi/js';
import { formatMoney } from '@/shared/lib/money';
import { TODAY, useMonthProgress } from '../overview-data';
import { WidgetCard } from './widget-card';

interface MonthlyExpenseProgressWidgetProps {
    title?: string;
}

export function MonthlyExpenseProgressWidget({ title }: MonthlyExpenseProgressWidgetProps) {
    const { data, loading, error } = useMonthProgress();
    const daysInMonth = new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 0).getDate();
    const elapsed = TODAY.getDate() / daysInMonth;
    const expense = data?.expense ?? 0;
    const estimated = elapsed > 0 ? expense / elapsed : expense;

    return (
        <WidgetCard title={title || 'Monthly Expense Progress'} icon={mdiCalendarClockOutline}>
            {!loading && !!error && !data ? (
                <div className="overview-widget__empty"><span>{error}</span></div>
            ) : (
                <>
                    <div className="overview-widget__amount text-headline-small text-expense">
                        {loading && !data ? 'Loading…' : formatMoney(expense)}
                    </div>
                    <div className="overview-widget__caption mt-2 flex justify-between">
                        <span>Month elapsed</span>
                        <span className="font-weight-medium">{Math.round(elapsed * 100)}%</span>
                    </div>
                    <div className="folio-ranking-progress mt-2">
                        <span style={{ width: `${elapsed * 100}%`, backgroundColor: 'rgb(var(--v-theme-primary))' }} />
                    </div>
                    <div className="mt-3 pt-3" style={{ borderTop: '1px solid rgba(var(--ebk-border), 0.09)' }}>
                        <div className="overview-widget__detail-row flex justify-between gap-3">
                            <span className="text-truncate">Estimated month-end expense</span>
                            <span className="overview-widget__amount font-weight-medium">
                                {loading && !data ? '…' : formatMoney(estimated)}
                            </span>
                        </div>
                        <div className="overview-widget__caption mt-2 flex justify-between gap-3">
                            <span className="text-truncate">Last month total</span>
                            <span className="overview-widget__amount">{loading && !data ? '…' : formatMoney(data?.lastMonthExpense ?? 0)}</span>
                        </div>
                    </div>
                </>
            )}
        </WidgetCard>
    );
}
