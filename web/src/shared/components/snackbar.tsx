import { useEffect } from 'react';
import { create } from 'zustand';
import { cn } from '@/shared/lib/utils';

interface SnackbarState {
    message: string;
    show: (message: string) => void;
    clear: () => void;
}

export const useSnackbarStore = create<SnackbarState>()((set) => ({
    message: '',
    show: (message) => set({ message }),
    clear: () => set({ message: '' }),
}));

export function showSnackbarMessage(message: string): void {
    useSnackbarStore.getState().show(message);
}

export function SnackBar() {
    const message = useSnackbarStore((state) => state.message);
    const clear = useSnackbarStore((state) => state.clear);

    useEffect(() => {
        if (!message) {
            return;
        }

        const timer = window.setTimeout(clear, 3000);
        return () => window.clearTimeout(timer);
    }, [message, clear]);

    return (
        <div className={cn('folio-snackbar', message && 'folio-snackbar--visible')} role="status" aria-live="polite">
            {message}
        </div>
    );
}
