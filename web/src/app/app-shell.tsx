import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { TopNavbar } from '@/app/top-navbar';
import { SnackBar } from '@/shared/components/snackbar';
import { useAuthStore } from '@/stores/auth';
import { useSettingsStore } from '@/stores/settings';
import { useAppPreferences } from '@/lib/app-preferences';
import { clearAllBrowserCaches } from '@/lib/cache';

export function AppShell() {
    const { pathname } = useLocation();
    const isHome = pathname === '/';
    const refreshProfile = useAuthStore((state) => state.refreshProfile);
    const mobilePreview = useSettingsStore((state) => state.mobilePreview);
    const forceDesktop = useSettingsStore((state) => state.forceDesktop);
    const [preferences] = useAppPreferences();
    const previewLayout = mobilePreview && !forceDesktop;

    useEffect(() => {
        if (useAuthStore.getState().token) {
            void refreshProfile();
        }
    }, [refreshProfile]);

    useEffect(() => {
        if (!preferences.clearCacheOnExit) {
            return;
        }

        const clearOnExit = () => { void clearAllBrowserCaches(); };
        window.addEventListener('pagehide', clearOnExit);
        return () => window.removeEventListener('pagehide', clearOnExit);
    }, [preferences.clearCacheOnExit]);

    return (
        <div className="folio-app" style={previewLayout ? { maxWidth: 480, margin: '0 auto' } : undefined}>
            <div className="folio-wallpaper" aria-hidden="true" />
            {isHome ? (
                <>
                    <TopNavbar />
                    <main className="folio-page">
                        <Outlet />
                    </main>
                </>
            ) : (
                <Outlet />
            )}
            <SnackBar />
        </div>
    );
}
