import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { TopNavbar } from '@/app/top-navbar';
import { SnackBar } from '@/shared/components/snackbar';
import { useAuthStore } from '@/stores/auth';

export function AppShell() {
    const { pathname } = useLocation();
    const isHome = pathname === '/';
    const refreshProfile = useAuthStore((state) => state.refreshProfile);

    useEffect(() => {
        if (useAuthStore.getState().token) {
            void refreshProfile();
        }
    }, [refreshProfile]);

    return (
        <div className="folio-app">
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
