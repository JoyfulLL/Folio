import { useEffect } from 'react';
import { cn } from '@/shared/lib/utils';
import { resolveBackendAssetUrl } from '@/lib/web';
import { useCustomIconsStore } from '@/stores/customIcons';
import { ALL_ACCOUNT_ICONS, ALL_CATEGORY_ICONS, DEFAULT_ACCOUNT_ICON, DEFAULT_CATEGORY_ICON } from '@/consts/icon';
import { IconType } from '@/core/icon';

const DEFAULT_COLOR = '#999999';

// Backend colors are usually six-digit hex without the leading '#'.
// CSS silently ignores those values, which made icons render as white glyphs.
export function normalizeCssColor(color?: string | number, fallback = DEFAULT_COLOR): string {
    if (color === undefined || color === null || color === '') {
        return fallback;
    }

    const value = String(color).trim();
    if (!value) {
        return fallback;
    }
    if (value.startsWith('#') || /^(rgb|rgba|hsl|hsla|var)\(/i.test(value) || value === 'transparent') {
        return value;
    }
    if (/^[0-9a-f]{3,8}$/i.test(value)) {
        return `#${value}`;
    }
    return value;
}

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
    const displayColor = normalizeCssColor(color);

    const isUserCustomIcon = iconType === IconType.UserCustom;
    const loadAllCustomIcons = useCustomIconsStore((state) => state.loadAllCustomIcons);
    const customIconOriginalUrl = useCustomIconsStore((state) => (
        isUserCustomIcon ? state.getUserCustomIconUrl(iconId) : undefined
    ));

    // Same as the original Vue app's ItemIconBase: rendering a user-custom icon
    // lazily loads the icon list, whose `originalUrl` entries carry the
    // server-generated scoped token required by GET /icons/:file.
    useEffect(() => {
        if (isUserCustomIcon) {
            loadAllCustomIcons({ force: false }).catch(() => undefined);
        }
    }, [isUserCustomIcon, loadAllCustomIcons]);

    const customIconUrl = isUserCustomIcon && customIconOriginalUrl
        ? resolveBackendAssetUrl(customIconOriginalUrl)
        : null;

    return (
        <span
            className={cn('folio-item-icon', className)}
            style={{ width: size, height: size }}
        >
            {customIconUrl ? (
                <img
                    src={customIconUrl}
                    alt=""
                    style={{ width: size, height: size, objectFit: 'contain' }}
                />
            ) : (
                <i
                    className={iconClass}
                    style={{ color: displayColor, fontSize: Math.round(size * 0.62) }}
                    aria-hidden="true"
                />
            )}
        </span>
    );
}

export function getCategoryIconClass(iconId: string | number): string {
    return resolveIconClass('category', iconId);
}

export function getAccountIconClass(iconId: string | number): string {
    return resolveIconClass('account', iconId);
}
