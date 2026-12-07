import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/shared/lib/utils';

interface MenuProps {
    trigger: (state: { open: boolean; toggle: () => void }) => ReactNode;
    children: (close: () => void) => ReactNode;
    align?: 'start' | 'end';
    className?: string;
    portal?: boolean;
}

interface PortalPosition {
    top: number;
    left?: number;
    right?: number;
}

export function Menu({ trigger, children, align = 'start', className, portal = false }: MenuProps) {
    const [open, setOpen] = useState(false);
    const [position, setPosition] = useState<PortalPosition | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        if (portal && rootRef.current) {
            const rect = rootRef.current.getBoundingClientRect();
            setPosition({
                top: rect.bottom + 6,
                left: align === 'end' ? undefined : rect.left,
                right: align === 'end' ? window.innerWidth - rect.right : undefined,
            });
        }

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
        const onScroll = () => setOpen(false);

        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        if (portal) {
            window.addEventListener('scroll', onScroll, { capture: true, passive: true });
        }

        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('scroll', onScroll, { capture: true });
        };
    }, [open, portal, align]);

    const panel = (
        <div
            ref={panelRef}
            className={cn('folio-menu__panel', align === 'end' && 'folio-menu__panel--end', portal && 'folio-menu__panel--fixed')}
            style={portal && position ? { position: 'fixed', top: position.top, left: position.left, right: position.right } : undefined}
            role="menu"
        >
            {children(() => setOpen(false))}
        </div>
    );

    return (
        <div ref={rootRef} className={cn('folio-menu', className)}>
            {trigger({ open, toggle: () => setOpen((value) => !value) })}
            {open && (portal ? createPortal(panel, document.body) : panel)}
        </div>
    );
}
