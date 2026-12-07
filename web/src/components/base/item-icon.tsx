import { cn } from '@/shared/lib/utils';
import { ALL_ACCOUNT_ICONS, ALL_CATEGORY_ICONS, DEFAULT_ACCOUNT_ICON, DEFAULT_CATEGORY_ICON } from '@/consts/icon';

const DEFAULT_COLOR = '#999999';

interface ItemIconProps {
    type: 'account' | 'category';
    iconType?: number;
    iconId: string | number;
    color?: string;
    size?: number;
    className?: string;
}

function resolveIconClass(type: 'account' | 'category', iconId: string | number): string {
    const id = typeof iconId === 'number' ? String(iconId) : iconId;

    if (type === 'account') {
        return (ALL_ACCOUNT_ICONS[id] ?? DEFAULT_ACCOUNT_ICON).icon;
    }

    return (ALL_CATEGORY_ICONS[id] ?? DEFAULT_CATEGORY_ICON).icon;
}

export function ItemIcon({ type, iconType, iconId, color, size = 30, className }: ItemIconProps) {
    const iconClass = resolveIconClass(type, iconId);
    const isUserCustom = iconType === 1;

    return (
        <span
            className={cn('folio-item-icon', className)}
            style={{ width: size, height: size, backgroundColor: isUserCustom ? undefined : (color || DEFAULT_COLOR) }}
        >
            <i
                className={iconClass}
                style={{ color: isUserCustom ? (color || DEFAULT_COLOR) : '#fff', fontSize: Math.round(size * 0.55) }}
                aria-hidden="true"
            />
        </span>
    );
}

export function getCategoryIconClass(iconId: string | number): string {
    return resolveIconClass('category', iconId);
}

export function getAccountIconClass(iconId: string | number): string {
    return resolveIconClass('account', iconId);
}
