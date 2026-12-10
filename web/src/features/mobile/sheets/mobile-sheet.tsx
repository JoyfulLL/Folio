import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { mdiCheck, mdiClose, mdiChevronRight } from '@mdi/js';
import { t } from '@/locales/t';

/* ------------------------------------------------------------------ */
/* MobileSheet — React equivalent of Framework7's <f7-sheet>           */
/* ------------------------------------------------------------------ */

export interface MobileSheetProps {
    show: boolean;
    onClose: () => void;
    children: ReactNode;
    className?: string;
    style?: CSSProperties;
    /** Called every time the sheet transitions to opened. */
    onOpen?: () => void;
    /** Called after the sheet has fully closed. */
    onClosed?: () => void;
    /** Disable backdrop / escape dismissal (for busy sheets). */
    dismissable?: boolean;
}

export function MobileSheet({
    show,
    onClose,
    children,
    className,
    style,
    onOpen,
    onClosed,
    dismissable = true,
}: MobileSheetProps) {
    const [mounted, setMounted] = useState(show);
    const [visible, setVisible] = useState(false);
    const openRef = useRef(onOpen);
    const closedRef = useRef(onClosed);
    const closeRef = useRef(onClose);
    openRef.current = onOpen;
    closedRef.current = onClosed;
    closeRef.current = onClose;

    useEffect(() => {
        if (show) {
            setMounted(true);
            const frame = requestAnimationFrame(() => setVisible(true));
            openRef.current?.();
            return () => cancelAnimationFrame(frame);
        }

        setVisible(false);
        const timer = window.setTimeout(() => {
            setMounted(false);
            closedRef.current?.();
        }, 260);
        return () => window.clearTimeout(timer);
    }, [show]);

    useEffect(() => {
        if (!mounted) {
            return;
        }
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previous;
        };
    }, [mounted]);

    useEffect(() => {
        if (!show || !dismissable) {
            return;
        }
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                closeRef.current?.();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [show, dismissable]);

    // Swipe-to-close on the swipe handler.
    const dragStart = useRef<number | null>(null);
    const [dragY, setDragY] = useState(0);
    const onPointerDown = useCallback((event: React.PointerEvent) => {
        if (!dismissable) {
            return;
        }
        dragStart.current = event.clientY;
        (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    }, [dismissable]);
    const onPointerMove = useCallback((event: React.PointerEvent) => {
        if (dragStart.current === null) {
            return;
        }
        setDragY(Math.max(0, event.clientY - dragStart.current));
    }, []);
    const onPointerUp = useCallback(() => {
        if (dragStart.current === null) {
            return;
        }
        if (dragY > 110 && dismissable) {
            closeRef.current?.();
        }
        dragStart.current = null;
        setDragY(0);
    }, [dragY, dismissable]);

    if (!mounted) {
        return null;
    }

    return createPortal(
        <div className={cn('f7-sheet-root', visible && 'f7-sheet-root--visible')}>
            <div
                className="f7-sheet-backdrop"
                onClick={() => dismissable && closeRef.current?.()}
            />
            <div
                className={cn('f7-sheet', className)}
                style={{ ...style, transform: dragY ? `translateY(${dragY}px)` : undefined }}
                role="dialog"
                aria-modal="true"
            >
                <div
                    className="swipe-handler"
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                >
                    <span className="swipe-handler__bar" />
                </div>
                {children}
            </div>
        </div>,
        document.body,
    );
}

/* ------------------------------------------------------------------ */
/* Sheet toolbar                                                       */
/* ------------------------------------------------------------------ */

export interface SheetToolbarProps {
    left?: ReactNode;
    right?: ReactNode;
    center?: ReactNode;
    /** Render the swipe-handler row above the toolbar (F7 toolbar-with-swipe-handler). */
    className?: string;
}

export function SheetToolbar({ left, right, center, className }: SheetToolbarProps) {
    return (
        <div className={cn('f7-toolbar', 'toolbar-with-swipe-handler', className)}>
            <div className="f7-toolbar__inner">
                <div className="f7-toolbar__side">{left}</div>
                {center && <div className="f7-toolbar__center">{center}</div>}
                <div className="f7-toolbar__side f7-toolbar__side--end">{right}</div>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Sheet building blocks                                               */
/* ------------------------------------------------------------------ */

export function SheetTitle({ children }: { children: ReactNode }) {
    return <div className="ebk-sheet-title"><b>{children}</b></div>;
}

export interface SheetButtonProps {
    text?: string;
    icon?: string;
    onClick?: () => void;
    fill?: boolean;
    round?: boolean;
    large?: boolean;
    disabled?: boolean;
    className?: string;
    ariaLabel?: string;
    color?: string;
}

export function SheetButton({
    text,
    icon,
    onClick,
    fill,
    round,
    large,
    disabled,
    className,
    ariaLabel,
    color,
}: SheetButtonProps) {
    return (
        <button
            type="button"
            className={cn(
                'f7-button',
                fill && 'f7-button--fill',
                round && 'f7-button--round',
                large && 'f7-button--large',
                disabled && 'disabled',
                className,
            )}
            style={color ? { background: color } : undefined}
            aria-label={ariaLabel ?? text}
            disabled={disabled}
            onClick={onClick}
        >
            {icon && <MdiIcon path={icon} size={18} />}
            {text}
        </button>
    );
}

export function SheetLink({
    text,
    icon,
    onClick,
    disabled,
    className,
    ariaLabel,
}: {
    text?: string;
    icon?: string;
    onClick?: () => void;
    disabled?: boolean;
    className?: string;
    ariaLabel?: string;
}) {
    return (
        <button
            type="button"
            className={cn('f7-link', disabled && 'disabled', className)}
            aria-label={ariaLabel ?? text}
            disabled={disabled}
            onClick={onClick}
        >
            {icon && <MdiIcon path={icon} size={18} />}
            {text && <span>{text}</span>}
        </button>
    );
}

export function SheetCloseButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
    return <SheetLink icon={mdiClose} ariaLabel={t('Close')} disabled={disabled} onClick={onClick} />;
}

export function SheetConfirmButton({ onClick, disabled, ariaLabel }: { onClick: () => void; disabled?: boolean; ariaLabel?: string }) {
    return (
        <SheetButton
            icon={mdiCheck}
            fill
            round
            disabled={disabled}
            ariaLabel={ariaLabel ?? t('Apply')}
            onClick={onClick}
        />
    );
}

/* ------------------------------------------------------------------ */
/* Framework7-style list                                               */
/* ------------------------------------------------------------------ */

export interface SheetListItemProps {
    title: ReactNode;
    after?: ReactNode;
    media?: ReactNode;
    iconStart?: ReactNode;
    selected?: boolean;
    checked?: boolean;
    checkbox?: boolean;
    chevron?: boolean;
    disabled?: boolean;
    hidden?: boolean;
    onClick?: () => void;
    className?: string;
    groupTitle?: boolean;
}

export function SheetListItem({
    title,
    after,
    media,
    iconStart,
    selected,
    checked,
    checkbox,
    chevron,
    disabled,
    hidden,
    onClick,
    className,
    groupTitle,
}: SheetListItemProps) {
    if (hidden) {
        return null;
    }
    return (
        <button
            type="button"
            className={cn(
                'f7-list-item',
                groupTitle && 'f7-list-item--group-title',
                selected && 'list-item-selected',
                disabled && 'disabled',
                className,
            )}
            disabled={disabled || groupTitle}
            onClick={onClick}
        >
            <div className="f7-list-item__content">
                {iconStart !== undefined && <span className="f7-list-item__check">{iconStart}</span>}
                {media && <span className="f7-list-item__media">{media}</span>}
                <span className="f7-list-item__title">{title}</span>
                {after !== undefined && <span className="f7-list-item__after">{after}</span>}
                {checkbox && (
                    <span className={cn('f7-list-item__checkbox', checked && 'f7-list-item__checkbox--checked')}>
                        {checked && <MdiIcon path={mdiCheck} size={14} />}
                    </span>
                )}
                {chevron && <MdiIcon path={mdiChevronRight} size={16} className="f7-list-item__chevron" />}
            </div>
        </button>
    );
}

export function SheetList({ children, dividers, className }: { children: ReactNode; dividers?: boolean; className?: string }) {
    return (
        <div className={cn('f7-list', dividers && 'f7-list--dividers', className)}>
            {children}
        </div>
    );
}

export function SheetPageContent({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
    return (
        <div className={cn('f7-page-content', className)} style={style}>
            {children}
        </div>
    );
}

export function SheetSegmented<T extends string>({
    options,
    value,
    onChange,
}: {
    options: Array<{ value: T; label: string }>;
    value: T;
    onChange: (value: T) => void;
}) {
    return (
        <div className="f7-segmented">
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    className={cn('f7-segmented__button', value === option.value && 'f7-segmented__button--active')}
                    onClick={() => onChange(option.value)}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

export function SheetSearchbar({
    value,
    placeholder,
    onChange,
    onFocus,
    clearable = true,
}: {
    value: string;
    placeholder?: string;
    onChange: (value: string) => void;
    onFocus?: () => void;
    clearable?: boolean;
}) {
    return (
        <div className="f7-searchbar">
            <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                value={value}
                placeholder={placeholder}
                onFocus={onFocus}
                onChange={(event) => onChange(event.target.value)}
            />
            {clearable && value && (
                <button type="button" aria-label={t('Clear')} onClick={() => onChange('')}>
                    <MdiIcon path={mdiClose} size={16} />
                </button>
            )}
        </div>
    );
}

/** The checkmark used as list-item "content-start" indicator. */
export function CheckedIcon({ checked, className }: { checked: boolean; className?: string }) {
    return (
        <span className={cn('list-item-checked-icon', className)} style={{ color: checked ? undefined : 'transparent' }}>
            <MdiIcon path={mdiCheck} size={16} />
        </span>
    );
}
