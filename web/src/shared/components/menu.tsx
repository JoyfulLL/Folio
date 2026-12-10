import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/shared/lib/utils';

interface MenuProps {
    trigger: (state: { open: boolean; toggle: () => void }) => ReactNode;
    children: (close: () => void) => ReactNode;
    align?: 'start' | 'end';
    className?: string;
    panelClassName?: string;
    portal?: boolean;
    /**
     * Stretch the portaled panel to the trigger's width so select-like pickers
     * line up with the control that opened them instead of their content width.
     */
    matchTriggerWidth?: boolean;
    openOnHover?: boolean;
}

interface PortalPosition {
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    width?: number;
    minWidth?: number;
    maxHeight?: number;
}

const PORTAL_MARGIN = 8;
const PORTAL_GAP = 6;
const MIN_CLAMPED_HEIGHT = 96;

export function Menu({
    trigger,
    children,
    align = 'start',
    className,
    panelClassName,
    portal = false,
    matchTriggerWidth = false,
    openOnHover = false,
}: MenuProps) {
    const [open, setOpen] = useState(false);
    const [position, setPosition] = useState<PortalPosition | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const hoverTimerRef = useRef<number | null>(null);
    const openedAtRef = useRef(0);

    useLayoutEffect(() => {
        if (!open) {
            setPosition(null);
            return;
        }

        openedAtRef.current = Date.now();

        const updatePortalPosition = (): void => {
            if (!portal || !rootRef.current || !panelRef.current) {
                return;
            }
            const rect = rootRef.current.getBoundingClientRect();
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;
            const panelHeight = panelRef.current.offsetHeight;

            // Vertical: open right below the trigger when there is room, flip
            // above when the panel fits there, and otherwise clamp the panel
            // into whichever side has more space so it never leaves the
            // viewport (the panel itself scrolls).
            const below = rect.bottom + PORTAL_GAP;
            const spaceBelow = viewportHeight - PORTAL_MARGIN - below;
            const spaceAbove = rect.top - PORTAL_GAP - PORTAL_MARGIN;
            const fitsBelow = panelHeight <= spaceBelow;
            const fitsAbove = panelHeight <= spaceAbove;
            let top: number | undefined;
            let bottom: number | undefined;
            let maxHeight: number | undefined;
            if (fitsBelow || (!fitsAbove && spaceBelow >= spaceAbove)) {
                top = below;
                if (!fitsBelow) {
                    maxHeight = Math.max(MIN_CLAMPED_HEIGHT, spaceBelow);
                }
            } else {
                // Anchor the panel's bottom edge to the trigger's top so a
                // later height change (filtering) keeps it attached.
                bottom = viewportHeight - rect.top + PORTAL_GAP;
                if (!fitsAbove) {
                    maxHeight = Math.max(MIN_CLAMPED_HEIGHT, spaceAbove);
                }
            }

            // Horizontal: keep the panel anchored to the trigger edge and
            // inside the viewport instead of letting a fixed panel width
            // detach it from the control that opened it.
            let left: number | undefined;
            let right: number | undefined;
            let width: number | undefined;
            let minWidth: number | undefined;
            if (matchTriggerWidth) {
                width = Math.min(rect.width, viewportWidth - PORTAL_MARGIN * 2);
                left = Math.max(PORTAL_MARGIN, Math.min(rect.left, viewportWidth - width - PORTAL_MARGIN));
                // Let the panel follow the trigger width exactly, even when the
                // trigger is narrower than the shared 12rem panel minimum.
                minWidth = width;
            } else if (align === 'end') {
                right = Math.max(PORTAL_MARGIN, viewportWidth - rect.right);
            } else {
                const panelWidth = panelRef.current.offsetWidth;
                left = Math.max(PORTAL_MARGIN, Math.min(rect.left, viewportWidth - panelWidth - PORTAL_MARGIN));
            }

            setPosition({ top, bottom, left, right, width, minWidth, maxHeight });
        };

        updatePortalPosition();
        window.addEventListener('resize', updatePortalPosition);

        const onPointerDown = (event: MouseEvent) => {
            const target = event.target as Node;
            if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) {
                setOpen(false);
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };
        const onScroll = (event: Event) => {
            const target = event.target as Node | null;
            // Scrolling inside the panel (or a focus-triggered scroll into it)
            // must not dismiss the menu.
            if (target && panelRef.current?.contains(target)) {
                return;
            }
            if (panelRef.current?.contains(document.activeElement)) {
                return;
            }
            if (Date.now() - openedAtRef.current < 250) {
                return;
            }
            setOpen(false);
        };

        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        if (portal) {
            window.addEventListener('scroll', onScroll, { capture: true, passive: true });
        }

        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('scroll', onScroll, { capture: true });
            window.removeEventListener('resize', updatePortalPosition);
        };
    }, [open, portal, align, matchTriggerWidth]);

    useLayoutEffect(() => {
        if (!open || (portal && !position)) {
            return;
        }

        panelRef.current?.querySelector<HTMLElement>('[data-menu-autofocus]')?.focus({ preventScroll: true });
    }, [open, portal, position]);

    useEffect(() => () => {
        if (hoverTimerRef.current !== null) {
            window.clearTimeout(hoverTimerRef.current);
        }
    }, []);

    function cancelHoverClose(): void {
        if (hoverTimerRef.current !== null) {
            window.clearTimeout(hoverTimerRef.current);
            hoverTimerRef.current = null;
        }
    }

    function scheduleHoverClose(): void {
        cancelHoverClose();
        hoverTimerRef.current = window.setTimeout(() => setOpen(false), 120);
    }

    function handleRootMouseEnter(): void {
        cancelHoverClose();
        if (openOnHover) {
            setOpen(true);
        }
    }

    const panel = (
        <div
            ref={panelRef}
            className={cn('folio-menu__panel', align === 'end' && 'folio-menu__panel--end', portal && 'folio-menu__panel--fixed', panelClassName)}
            style={portal ? {
                position: 'fixed',
                // Always set both insets: the stylesheet anchors non-portal
                // panels with `top: calc(100% + 6px)`, which would override the
                // bottom-anchored (flip-above) placement if left as `auto`.
                top: position?.top ?? 'auto',
                bottom: position?.bottom ?? 'auto',
                left: position?.left,
                right: position?.right,
                width: position?.width,
                minWidth: position?.minWidth,
                maxHeight: position?.maxHeight,
                visibility: position ? 'visible' : 'hidden',
            } : undefined}
            role="menu"
            onMouseEnter={openOnHover ? cancelHoverClose : undefined}
            onMouseLeave={openOnHover ? scheduleHoverClose : undefined}
        >
            {children(() => setOpen(false))}
        </div>
    );

    return (
        <div
            ref={rootRef}
            className={cn('folio-menu', className)}
            onMouseEnter={openOnHover ? handleRootMouseEnter : undefined}
            onMouseLeave={openOnHover ? scheduleHoverClose : undefined}
        >
            {trigger({
                open,
                toggle: () => {
                    cancelHoverClose();
                    setOpen((value) => !value);
                },
            })}
            {open && (portal ? createPortal(panel, document.body) : panel)}
        </div>
    );
}
