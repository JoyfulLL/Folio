import { ApiError } from '@/api/client';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import logger from '@/lib/logger';

function messageOf(reason: unknown): string {
    if (reason instanceof ApiError) {
        return reason.errorMessage;
    }
    if (reason instanceof Error && reason.message) {
        return reason.message;
    }
    if (typeof reason === 'string' && reason) {
        return reason;
    }
    return 'Something went wrong. Please try again.';
}

let installed = false;

/**
 * Catch errors that escape React's render tree (unhandled promise rejections
 * and uncaught runtime errors) so a single failed async call cannot leave the
 * app blank or silent. Render errors are still handled by the ErrorBoundary.
 */
export function installGlobalErrorHandlers(): void {
    if (installed || typeof window === 'undefined') {
        return;
    }
    installed = true;

    window.addEventListener('unhandledrejection', (event) => {
        logger.error('Unhandled promise rejection', event.reason);
        // Avoid showing noisy cancel/abort rejections as user-facing errors.
        if (event.reason instanceof DOMException && event.reason.name === 'AbortError') {
            return;
        }
        showSnackbarMessage(messageOf(event.reason));
    });

    window.addEventListener('error', (event) => {
        logger.error('Uncaught runtime error', event.error ?? event.message);
        showSnackbarMessage(messageOf(event.error ?? event.message));
    });
}
