import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { isUserLogined, isUserUnlocked } from '@/lib/userstate';
import { useAuthStore } from '@/stores/auth';

export function RequireAuth({ children }: { children?: ReactNode }) {
    const token = useAuthStore((state) => state.token);
    const location = useLocation();

    if (!token && !isUserLogined()) {
        return <Navigate to="/login" replace state={{ from: location }} />;
    }

    if (!isUserUnlocked()) {
        return <Navigate to="/unlock" replace state={{ from: location }} />;
    }

    return children ?? <Outlet />;
}
