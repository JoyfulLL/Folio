import type { FallbackProps } from 'react-error-boundary';
import { GlassButton, GlassCard } from '@/components/liquid-glass';

export function AppErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
    const message = error instanceof Error ? error.message : String(error);

    return (
        <div className="flex min-h-dvh items-center justify-center p-6">
            <div className="folio-wallpaper" aria-hidden="true" />
            <GlassCard className="w-full max-w-md p-6 text-center">
                <h1 className="text-lg font-semibold">Something went wrong</h1>
                <p className="mt-2 text-sm text-muted-foreground break-words">{message}</p>
                <GlassButton className="mx-auto mt-5" onClick={resetErrorBoundary}>
                    Try again
                </GlassButton>
            </GlassCard>
        </div>
    );
}
