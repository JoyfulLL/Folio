import { useEffect, type ReactNode } from 'react';
import { AppShell } from '@/app/app-shell';
import { MobileShell } from '@/app/mobile-shell';
import { useMobileUi } from '@/shared/lib/use-mobile';

export function ResponsiveShell() {
    const mobile = useMobileUi();

    useEffect(() => {
        document.documentElement.classList.toggle('folio-mobile-root', mobile);
        return () => document.documentElement.classList.remove('folio-mobile-root');
    }, [mobile]);

    return mobile ? <MobileShell /> : <AppShell />;
}

interface ResponsivePageProps {
    mobile: ReactNode;
    desktop: ReactNode;
}

export function ResponsivePage({ mobile: mobilePage, desktop }: ResponsivePageProps) {
    const mobile = useMobileUi();
    return mobile ? mobilePage : desktop;
}
