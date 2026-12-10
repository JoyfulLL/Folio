import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { mdiChevronRight } from '@mdi/js';

interface MobileListGroupProps {
    title?: ReactNode;
    footer?: ReactNode;
    children: ReactNode;
}

export function MobileListGroup({ title, footer, children }: MobileListGroupProps) {
    return (
        <section className="mobile-list-group">
            {title && <div className="mobile-list-group__title">{title}</div>}
            <div className="mobile-list-group__inner">{children}</div>
            {footer && <div className="mobile-list-group__footer">{footer}</div>}
        </section>
    );
}

interface MobileRowProps {
    icon?: ReactNode;
    title: ReactNode;
    subtitle?: ReactNode;
    after?: ReactNode;
    to?: string;
    onClick?: () => void;
    chevron?: boolean;
    className?: string;
}

export function MobileRow({
    icon,
    title,
    subtitle,
    after,
    to,
    onClick,
    chevron = true,
    className,
}: MobileRowProps) {
    const content = (
        <>
            {icon && <span className="mobile-row__icon">{icon}</span>}
            <span className="mobile-row__text">
                <span className="mobile-row__title">{title}</span>
                {subtitle && <span className="mobile-row__subtitle">{subtitle}</span>}
            </span>
            {after && <span className="mobile-row__after">{after}</span>}
            {chevron && <MdiIcon path={mdiChevronRight} size={18} className="mobile-row__chevron" />}
        </>
    );
    const rowClass = cn('mobile-row', className);

    if (to) {
        return (
            <Link to={to} className={rowClass}>
                {content}
            </Link>
        );
    }

    return (
        <button type="button" className={rowClass} onClick={onClick}>
            {content}
        </button>
    );
}

interface MobileSegmentedProps<T extends string> {
    options: Array<{ value: T; label: string }>;
    value: T;
    onChange: (value: T) => void;
    ariaLabel?: string;
}

export function MobileSegmented<T extends string>({ options, value, onChange, ariaLabel }: MobileSegmentedProps<T>) {
    return (
        <div className="mobile-segmented" role="tablist" aria-label={ariaLabel}>
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    role="tab"
                    aria-selected={option.value === value}
                    className={cn('mobile-segmented__item', option.value === value && 'mobile-segmented__item--active')}
                    onClick={() => onChange(option.value)}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

interface MobileIconBadgeProps {
    color?: string;
    children: ReactNode;
}

export function MobileIconBadge({ color, children }: MobileIconBadgeProps) {
    const normalized = color ? (color.startsWith('#') ? color : `#${color}`) : undefined;
    return (
        <span className="mobile-icon-badge" style={normalized ? { background: `${normalized}1f`, color: normalized } : undefined}>
            {children}
        </span>
    );
}

interface MobileFixedNavProps {
    className: string;
    ariaLabel: string;
    children: ReactNode;
}

/**
 * Fixed bottom bars must live outside the animated page wrapper: a transformed
 * ancestor would otherwise become their containing block.
 */
export function MobileFixedNav({ className, ariaLabel, children }: MobileFixedNavProps) {
    return createPortal(
        <nav className={className} aria-label={ariaLabel}>{children}</nav>,
        document.body,
    );
}

interface MobileSkeletonListProps {
    rows?: number;
    compact?: boolean;
}

export function MobileSkeletonList({ rows = 6, compact = false }: MobileSkeletonListProps) {
    return (
        <div className={cn('mobile-skeleton-list', compact && 'mobile-skeleton-list--compact')} aria-hidden="true">
            {Array.from({ length: rows }, (_, index) => (
                <div key={index} className="mobile-skeleton-row">
                    <span className="mobile-skeleton-bar mobile-skeleton-bar--icon" />
                    <span className="mobile-skeleton-lines">
                        <span className="mobile-skeleton-bar mobile-skeleton-bar--title" />
                        <span className="mobile-skeleton-bar mobile-skeleton-bar--text" />
                        <span className="mobile-skeleton-bar mobile-skeleton-bar--short" />
                    </span>
                    <span className="mobile-skeleton-bar mobile-skeleton-bar--amount" />
                </div>
            ))}
        </div>
    );
}

export function MobileSkeletonChart() {
    return (
        <div className="mobile-skeleton-chart" aria-hidden="true">
            <span className="mobile-skeleton-bar mobile-skeleton-bar--chart-title" />
            <span className="mobile-skeleton-circle" />
            <span className="mobile-skeleton-bar mobile-skeleton-bar--chart-total" />
            <div className="mobile-skeleton-chart__rows">
                <span className="mobile-skeleton-bar" />
                <span className="mobile-skeleton-bar" />
                <span className="mobile-skeleton-bar" />
            </div>
        </div>
    );
}
