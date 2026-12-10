import { useEffect } from 'react';
import { cn } from '@/shared/lib/utils';
import { getCategoryIconClass, getAccountIconClass, normalizeCssColor } from '@/components/base/item-icon';
import { resolveBackendAssetUrl } from '@/lib/web';
import { useCustomIconsStore } from '@/stores/customIcons';
import { IconType } from '@/core/icon';
import { ALL_ACCOUNT_ICONS, ALL_CATEGORY_ICONS } from '@/consts/icon';

/**
 * Sheets render icons described by an F7 icon id (e.g. "account" / "category"
 * icon sets, or a fixed CSS class such as "las la-wallet"). This wrapper
 * reproduces the Vue mobile ItemIcon for those cases.
 */
export function ItemIcon({
    iconType,
    iconId,
    color,
    size = 24,
    className,
}: {
    iconType?: string | number;
    iconId: string;
    color?: string;
    size?: number;
    className?: string;
}) {
    const isUserCustomIcon = iconType === String(IconType.UserCustom);
    const loadAllCustomIcons = useCustomIconsStore((state) => state.loadAllCustomIcons);
    const customIconOriginalUrl = useCustomIconsStore((state) => (
        isUserCustomIcon ? state.getUserCustomIconUrl(iconId) : undefined
    ));

    // Lazy-load the icon list like the Vue app so `originalUrl` (with its
    // server-generated scoped token) becomes available for existing icons.
    useEffect(() => {
        if (isUserCustomIcon) {
            loadAllCustomIcons({ force: false }).catch(() => undefined);
        }
    }, [isUserCustomIcon, loadAllCustomIcons]);

    let iconClass = '';

    if (isUserCustomIcon) {
        iconClass = iconId;
    } else if (iconType === 'account') {
        iconClass = getAccountIconClass(iconId);
    } else if (iconType === 'category' || iconType === undefined || iconType === '0') {
        iconClass = getCategoryIconClass(iconId);
    } else if (iconType === 'fixed' || iconType === 'fixed-f7') {
        iconClass = iconId;
    } else {
        // A numeric IconType we did not explicitly branch on still maps to a
        // known system icon set when the id exists there.
        iconClass = ALL_CATEGORY_ICONS[iconId]
            ? getCategoryIconClass(iconId)
            : ALL_ACCOUNT_ICONS[iconId]
                ? getAccountIconClass(iconId)
                : iconId;
    }

    const customIconUrl = isUserCustomIcon && customIconOriginalUrl
        ? resolveBackendAssetUrl(customIconOriginalUrl)
        : null;

    return (
        <span className={cn('sheets-item-icon', className)} style={{ width: size, height: size }}>
            {customIconUrl ? (
                <img src={customIconUrl} alt="" style={{ width: size, height: size, objectFit: 'contain' }} />
            ) : (
                <i className={iconClass} style={{ color: normalizeCssColor(color), fontSize: Math.round(size * 0.85) }} aria-hidden="true" />
            )}
        </span>
    );
}
