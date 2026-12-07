import { Link } from 'react-router';
import { GlassCard } from '@/components/liquid-glass';

export function NotFoundPage() {
    return (
        <div className="flex min-h-[70vh] items-center justify-center p-6">
            <GlassCard className="flex w-full max-w-md flex-col items-center gap-3 p-10 text-center">
                <span className="text-6xl font-bold leading-none text-primary">404</span>
                <h1 className="text-title-large font-weight-medium">Page Not Found</h1>
                <p className="text-body-medium text-medium-emphasis">
                    The page you are looking for does not exist or may have been moved.
                </p>
                <Link to="/" className="folio-btn folio-btn--tonal mt-2">
                    Back to Overview
                </Link>
            </GlassCard>
        </div>
    );
}
