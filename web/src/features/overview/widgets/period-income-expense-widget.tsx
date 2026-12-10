import { Link } from 'react-router';
import { mdiDotsVertical, mdiListBoxOutline } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { formatMoney } from '@/shared/lib/money';
import { WidgetCard } from './widget-card';

interface PeriodIncomeExpenseWidgetProps {
    title: string;
    icon: string;
    income: number;
    expense: number;
    footer: string;
    detailsUrl?: string;
    editing?: boolean;
}

export function PeriodIncomeExpenseWidget({ title, icon, income, expense, footer, detailsUrl, editing }: PeriodIncomeExpenseWidgetProps) {
    const action = editing || !detailsUrl ? undefined : (
        <Menu
            align="end"
            trigger={({ toggle }) => (
                <button type="button" className="folio-nav-btn" aria-label="More" title="More" onClick={toggle}>
                    <MdiIcon path={mdiDotsVertical} size={18} />
                </button>
            )}
        >
            {(close) => (
                <Link to={detailsUrl} className="folio-menu__item" onClick={close}>
                    <MdiIcon path={mdiListBoxOutline} size={18} /> View Details
                </Link>
            )}
        </Menu>
    );

    return (
        <WidgetCard title={title} icon={icon} action={action} bodyClassName="flex flex-col">
            <div className="period-income-expense-widget__body flex flex-1 flex-col">
                <div className="period-income-expense-widget__content">
                    <div className="period-income-expense-widget__metrics">
                        <div className="overview-widget__stat">
                            <span className="overview-widget__caption">
                                <span className="overview-widget__dot bg-income" />
                                Income
                            </span>
                            <div className="overview-widget__amount text-headline-small text-truncate text-income">
                                {formatMoney(income)}
                            </div>
                        </div>
                        <div className="overview-widget__stat">
                            <span className="overview-widget__caption">
                                <span className="overview-widget__dot bg-expense" />
                                Expense
                            </span>
                            <div className="overview-widget__amount text-headline-small text-truncate text-expense">
                                {formatMoney(expense)}
                            </div>
                        </div>
                    </div>

                    <svg
                        className="period-income-expense-widget__illustration mt-2"
                        viewBox="0 0 144 112"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        aria-hidden="true"
                        focusable="false"
                    >
                        <circle cx="78" cy="57" r="45" fill="currentColor" opacity="0.055" />
                        <circle cx="124" cy="20" r="3" fill="currentColor" opacity="0.2" />
                        <circle cx="18" cy="89" r="2" fill="currentColor" opacity="0.2" />
                        <rect className="period-income-expense-widget__paper" x="40" y="17" width="65" height="80" rx="10" />
                        <path d="M54 34H76M54 44H90M54 54H80" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.18" />
                        <rect x="53" y="69" width="39" height="14" rx="5" fill="currentColor" opacity="0.08" />
                        <path d="M60 76H76" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
                        <g className="period-income-expense-widget__flow">
                            <circle cx="34" cy="44" r="17" />
                            <path d="M26 44H42M36 38L42 44L36 50" />
                            <circle cx="108" cy="79" r="17" />
                            <path d="M100 79H116M106 73L100 79L106 85" />
                        </g>
                    </svg>
                </div>

                <div className="overview-widget__footer">{footer}</div>
            </div>
        </WidgetCard>
    );
}
