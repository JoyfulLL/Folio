import { useEffect, useState } from 'react';
import { mdiClose, mdiOnepassword } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard } from '@/features/settings/settings-controls';
import {
    twoFactorDisable,
    twoFactorEnableConfirm,
    twoFactorEnableRequest,
    twoFactorRecoveryRegenerate,
    twoFactorStatus,
    type TwoFactorEnableResponse,
} from '@/api/settings';
import { updateCurrentToken } from '@/lib/userstate';
import { useAuthStore } from '@/stores/auth';
import '@/styles/legacy/settings-pages.scss';

function messageOf(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

export function TwoFactorSettingsPage() {
    const [enabled, setEnabled] = useState<boolean | null>(null);
    const [enableRequest, setEnableRequest] = useState<TwoFactorEnableResponse | null>(null);
    const [passcode, setPasscode] = useState('');
    const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
    const [showCodesDialog, setShowCodesDialog] = useState(false);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let active = true;
        twoFactorStatus()
            .then((status) => { if (active) setEnabled(status.enable); })
            .catch((error: unknown) => showSnackbarMessage(messageOf(error, 'Failed to load two-factor status')));
        return () => { active = false; };
    }, []);

    function applyNewToken(token?: string): void {
        if (!token) return;
        updateCurrentToken(token);
        useAuthStore.setState({ token });
    }

    async function requestEnable(): Promise<void> {
        setBusy(true);
        try {
            const result = await twoFactorEnableRequest();
            setEnableRequest(result);
            setPasscode('');
        } catch (error) {
            showSnackbarMessage(messageOf(error, 'Unable to start two-factor setup'));
        } finally {
            setBusy(false);
        }
    }

    async function confirmEnable(): Promise<void> {
        if (!enableRequest || passcode.length !== 6) {
            showSnackbarMessage('Enter the 6-digit passcode from your authenticator app');
            return;
        }
        setBusy(true);
        try {
            const result = await twoFactorEnableConfirm({ secret: enableRequest.secret, passcode });
            applyNewToken(result.token);
            setEnabled(true);
            setEnableRequest(null);
            setRecoveryCodes(result.recoveryCodes);
            setShowCodesDialog(true);
            showSnackbarMessage('Two-factor authentication enabled');
        } catch (error) {
            showSnackbarMessage(messageOf(error, 'Unable to enable two-factor authentication'));
        } finally {
            setBusy(false);
        }
    }

    async function disable(): Promise<void> {
        const password = window.prompt('Enter your password to disable two-factor authentication');
        if (password === null) return;
        setBusy(true);
        try {
            await twoFactorDisable({ password });
            setEnabled(false);
            setRecoveryCodes([]);
            showSnackbarMessage('Two-factor authentication disabled');
        } catch (error) {
            showSnackbarMessage(messageOf(error, 'Unable to disable two-factor authentication'));
        } finally {
            setBusy(false);
        }
    }

    async function regenerate(): Promise<void> {
        const password = window.prompt('Enter your password to regenerate recovery codes');
        if (password === null) return;
        setBusy(true);
        try {
            const result = await twoFactorRecoveryRegenerate({ password });
            setRecoveryCodes(result.recoveryCodes);
            setShowCodesDialog(true);
            showSnackbarMessage('Recovery codes regenerated');
        } catch (error) {
            showSnackbarMessage(messageOf(error, 'Unable to regenerate recovery codes'));
        } finally {
            setBusy(false);
        }
    }

    return (
        <SettingCard title="Two-Factor Authentication">
            <div className="folio-panel__body flex flex-col gap-4">
                <div className="flex items-center gap-4">
                    <span className="folio-item-icon">
                        <MdiIcon path={mdiOnepassword} size={28} />
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                        <span className="text-body-large">
                            {enabled === null
                                ? 'Loading two-factor status…'
                                : enabled
                                    ? 'Two-factor authentication is enabled'
                                    : 'Two-factor authentication is disabled'}
                        </span>
                        <span className="text-body-small text-medium-emphasis">
                            Use an authenticator app to add an extra layer of security to your account.
                        </span>
                    </div>
                    {enabled === false && (
                        <button type="button" className="folio-btn folio-btn--primary ms-auto" disabled={busy} onClick={() => void requestEnable()}>
                            Enable
                        </button>
                    )}
                </div>
            </div>

            {enableRequest && (
                <div className="folio-panel__body flex flex-col gap-4">
                    <hr className="folio-divider" />
                    <span className="text-body-large">Scan the QR code with your authenticator app</span>
                    <img src={enableRequest.qrcode} alt="Two-factor QR code" className="w-60 h-60" />
                    <span className="font-mono text-body-small">{enableRequest.secret}</span>
                    <input
                        className="folio-input"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="6-digit passcode"
                        value={passcode}
                        onChange={(event) => setPasscode(event.target.value.replace(/\D/g, ''))}
                    />
                    <div className="flex flex-wrap gap-3">
                        <button type="button" className="folio-btn folio-btn--primary" disabled={busy} onClick={() => void confirmEnable()}>Confirm</button>
                        <button type="button" className="folio-btn" disabled={busy} onClick={() => setEnableRequest(null)}>Cancel</button>
                    </div>
                </div>
            )}

            {enabled === true && (
                <>
                    <hr className="folio-divider" />
                    <div className="folio-panel__body flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <span className="text-body-large">Recovery Codes</span>
                            {recoveryCodes.length > 0 ? (
                                <div className="grid grid-cols-2 gap-2">
                                    {recoveryCodes.map((code) => (
                                        <span key={code} className="folio-chip font-mono">{code}</span>
                                    ))}
                                </div>
                            ) : (
                                <span className="text-body-medium text-medium-emphasis">No recovery codes are displayed. Generate a new set if needed.</span>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <button type="button" className="folio-btn" disabled={busy} onClick={() => void regenerate()}>Generate New Recovery Codes</button>
                            <button type="button" className="folio-btn folio-btn--danger" disabled={busy} onClick={() => void disable()}>Disable Two-Factor Authentication</button>
                        </div>
                    </div>
                </>
            )}

            {showCodesDialog && (
                <div
                    className="folio-dialog-overlay"
                    onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCodesDialog(false); }}
                >
                    <div className="folio-dialog folio-dialog--narrow" role="dialog" aria-modal="true" aria-label="Recovery Codes">
                        <div className="folio-dialog__header">
                            <h2 className="folio-dialog__title">Recovery Codes</h2>
                            <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={() => setShowCodesDialog(false)}>
                                <MdiIcon path={mdiClose} size={22} />
                            </button>
                        </div>
                        <div className="folio-dialog__content flex flex-col gap-3">
                            <span className="text-body-medium text-medium-emphasis">
                                Store these codes in a safe place. Each code can be used once to sign in to your account.
                            </span>
                            <div className="grid grid-cols-2 gap-2">
                                {recoveryCodes.map((code) => (
                                    <span key={code} className="folio-chip font-mono">{code}</span>
                                ))}
                            </div>
                        </div>
                        <div className="folio-dialog__footer">
                            <button type="button" className="folio-btn folio-btn--primary" onClick={() => setShowCodesDialog(false)}>Done</button>
                        </div>
                    </div>
                </div>
            )}
        </SettingCard>
    );
}
