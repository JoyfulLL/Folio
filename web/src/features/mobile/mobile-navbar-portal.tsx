import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface MobileNavbarPortalContextValue {
    actionsEl: HTMLElement | null;
    titleEl: HTMLElement | null;
    setTitleOverride: (title: string | null) => void;
}

export const MobileNavbarPortalContext = createContext<MobileNavbarPortalContextValue>({
    actionsEl: null,
    titleEl: null,
    setTitleOverride: () => undefined,
});

interface MobileNavbarPortalProps {
    slot?: 'actions' | 'title';
    children: ReactNode;
}

/**
 * Renders page-specific controls into the shell's fixed navbar. The shell
 * exposes the slot elements through a callback ref, so no page-local state is
 * lifted and no React nodes are stored in a global store.
 */
export function MobileNavbarPortal({ slot = 'actions', children }: MobileNavbarPortalProps) {
    const { actionsEl, titleEl } = useContext(MobileNavbarPortalContext);
    const target = slot === 'title' ? titleEl : actionsEl;

    return target ? createPortal(children, target) : null;
}

/** Lets a page replace the static route title (e.g. the transaction view name). */
export function useMobileNavbarTitle(title: string | null): void {
    const { setTitleOverride } = useContext(MobileNavbarPortalContext);

    useEffect(() => {
        setTitleOverride(title);
        return () => setTitleOverride(null);
    }, [setTitleOverride, title]);
}
