let pendingInput: HTMLInputElement | null = null;
let cleanupTimer: number | undefined;

function clearPendingInput(): void {
    if (cleanupTimer !== undefined) {
        window.clearTimeout(cleanupTimer);
        cleanupTimer = undefined;
    }

    if (pendingInput?.isConnected) {
        pendingInput.remove();
    }

    pendingInput = null;
}

/**
 * Open the mobile numeric keyboard while the user is still inside the click
 * gesture. The temporary input keeps the keyboard alive until the routed add
 * page mounts and transfers focus to the real amount field.
 */
export function prepareAmountKeyboard(): void {
    if (typeof document === 'undefined') {
        return;
    }

    if (!pendingInput?.isConnected) {
        const input = document.createElement('input');
        input.type = 'text';
        input.inputMode = 'decimal';
        input.autocomplete = 'off';
        input.tabIndex = -1;
        input.style.position = 'fixed';
        input.style.top = '0';
        input.style.left = '0';
        input.style.width = '1px';
        input.style.height = '1px';
        input.style.opacity = '0';
        input.style.pointerEvents = 'none';
        input.style.border = '0';
        input.style.padding = '0';
        input.style.margin = '0';
        document.body.appendChild(input);
        pendingInput = input;
    }

    pendingInput.focus();

    if (cleanupTimer !== undefined) {
        window.clearTimeout(cleanupTimer);
    }
    cleanupTimer = window.setTimeout(clearPendingInput, 3000);
}

/** Move the already-open keyboard from the temporary input to the real field. */
export function focusAmountInput(input: HTMLInputElement | null): void {
    if (!input) {
        return;
    }

    if (cleanupTimer !== undefined) {
        window.clearTimeout(cleanupTimer);
        cleanupTimer = undefined;
    }

    const previousInput = pendingInput;
    input.focus({ preventScroll: true });

    if (previousInput?.isConnected) {
        previousInput.remove();
    }

    pendingInput = null;
}
