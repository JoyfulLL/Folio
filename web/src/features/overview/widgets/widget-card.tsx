import type { ReactNode } from 'react';
import { GlassCard } from '@/components/liquid-glass';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';

interface WidgetCardProps {
    title: string;
    icon: string;
    action?: ReactNode;
    className?: string;
    bodyClassName?: string;
    children: ReactNode;
}

export function WidgetCard({ title, icon, action, className, bodyClassName, children }: WidgetCardProps) {
    return (
        <GlassCard className={cn('overview-widget relative h-full rounded-[12px]', className)}>
            <div className="shrink-0 px-4 pt-4 pb-2">
                <div className="overview-widget__header">
                    <MdiIcon path={icon} size={20} className="overview-widget__icon text-primary" />
                    <span className="overview-widget__title text-title-small" title={title}>{title}</span>
                    {action}
                </div>
            </div>
            <div className={cn('overview-widget__body', bodyClassName)}>{children}</div>
        </GlassCard>
    );
}
