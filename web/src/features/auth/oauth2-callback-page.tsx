import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { mdiLoading } from '@mdi/js';

export function OAuth2CallbackPage() {
    const navigate = useNavigate();

    useEffect(() => {
        const timer = window.setTimeout(() => {
            navigate('/');
        }, 1500);

        return () => window.clearTimeout(timer);
    }, [navigate]);

    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4">
            <MdiIcon path={mdiLoading} size={48} className="animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Processing sign-in, please wait...</p>
        </div>
    );
}
