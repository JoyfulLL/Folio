import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { refreshToken, revokeToken } from '@/api/tokens';
import type { UserBasicInfo } from '@/api/types';
import { getApplicationSettings } from '@/lib/settings';
import {
    clearCurrentTokenAndUserInfo,
    getCurrentToken,
    getWebAuthnCredentialId,
    unlockTokenByPinCode,
    unlockTokenByWebAuthn,
} from '@/lib/userstate';
import { isWebAuthnSupported, verifyWebAuthnCredential } from '@/lib/webauthn';
import { useAuthStore } from '@/stores/auth';
import packageInfo from '../../../package.json';

export function UnlockPage() {
    const navigate = useNavigate();
    const [pin, setPin] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [webAuthnAvailable, setWebAuthnAvailable] = useState(false);
    const user = useAuthStore((state) => state.user);
    const applySession = useAuthStore((state) => state.applySession);
    const refreshProfile = useAuthStore((state) => state.refreshProfile);

    useEffect(() => {
        const settings = getApplicationSettings();
        setWebAuthnAvailable(
            !!settings.applicationLockWebAuthn
            && !!getWebAuthnCredentialId()
            && isWebAuthnSupported(),
        );
    }, []);

    async function finishUnlock(): Promise<void> {
        let token = getCurrentToken();
        let refreshedUser = user;

        try {
            const response = await refreshToken();

            if (response.newToken) {
                token = response.newToken;

                if (response.oldTokenId) {
                    void revokeToken(response.oldTokenId).catch(() => undefined);
                }
            }

            if (response.user) {
                refreshedUser = response.user as UserBasicInfo;
            }
        } catch {
            // Keep the decrypted local token if refreshing is unavailable.
        }

        if (!token) {
            showSnackbarMessage('Unable to unlock application');
            return;
        }

        applySession({ token, user: refreshedUser } as Parameters<typeof applySession>[0]);
        void refreshProfile();
        showSnackbarMessage('Application unlocked');
        navigate('/', { replace: true });
    }

    async function unlockByPin(event: FormEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();

        const loginName = user?.username;

        if (!loginName) {
            showSnackbarMessage('Unable to unlock: no signed-in user');
            return;
        }

        if (pin.length !== 6) {
            showSnackbarMessage('Please enter a 6-digit PIN code');
            return;
        }

        setSubmitting(true);
        try {
            if (!unlockTokenByPinCode(loginName, pin)) {
                showSnackbarMessage('Incorrect PIN code');
                return;
            }
            await finishUnlock();
        } catch {
            showSnackbarMessage('Incorrect PIN code');
        } finally {
            setPin('');
            setSubmitting(false);
        }
    }

    async function unlockByWebAuthn(): Promise<void> {
        const loginName = user?.username;
        const credentialId = getWebAuthnCredentialId();

        if (!loginName || !credentialId) {
            showSnackbarMessage('WebAuthn is not configured');
            return;
        }

        setSubmitting(true);
        try {
            const credential = await verifyWebAuthnCredential(user, credentialId);

            if (credential.userName !== loginName) {
                showSnackbarMessage('WebAuthn credential is invalid');
                return;
            }

            if (!unlockTokenByWebAuthn(credential.id, credential.userName, credential.userSecret)) {
                showSnackbarMessage('Failed to authenticate with WebAuthn');
                return;
            }
            await finishUnlock();
        } catch {
            showSnackbarMessage('WebAuthn authentication was cancelled or failed');
        } finally {
            setSubmitting(false);
        }
    }

    function relogin(): void {
        clearCurrentTokenAndUserInfo(true);
        navigate('/login', { replace: true });
    }

    return (
        <div className="mx-auto mt-6 w-full max-w-sm">
            <GlassCard className="p-6">
                <img src="img/folio-192.png" alt="" className="mx-auto size-12 rounded-xl" />
                <h1 className="mt-4 text-center text-lg font-semibold">Unlock Application</h1>
                <p className="mt-1 text-center text-sm text-muted-foreground">
                    Please enter your 6-digit PIN code to unlock application.
                </p>
                <form className="mt-5 space-y-3" onSubmit={(event) => void unlockByPin(event)}>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">PIN Code</span>
                        <input
                            type="password"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="6-digit PIN code"
                            className="folio-input text-center tracking-[0.5em]"
                            maxLength={6}
                            value={pin}
                            onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
                        />
                    </label>
                    <GlassButton material="tinted" className="w-full bg-primary text-primary-foreground" type="submit" disabled={submitting || pin.length !== 6}>
                        {submitting ? 'Unlocking…' : 'Unlock with PIN Code'}
                    </GlassButton>
                </form>
                {webAuthnAvailable && (
                    <button
                        type="button"
                        className="folio-btn mt-3 w-full"
                        disabled={submitting}
                        onClick={() => void unlockByWebAuthn()}
                    >
                        Unlock with WebAuthn
                    </button>
                )}
                <p className="mt-4 text-center text-xs text-muted-foreground">
                    <span className="me-1">Can&apos;t Unlock?</span>
                    <button type="button" className="underline underline-offset-2" onClick={relogin}>
                        Re-login
                    </button>
                </p>
                <p className="mt-3 text-center text-xs text-muted-foreground">Folio {packageInfo.version}</p>
            </GlassCard>
        </div>
    );
}
