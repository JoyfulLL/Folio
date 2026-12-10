import { useEffect, useState } from 'react';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSwitch } from '@/features/settings/settings-controls';
import { useAuthStore } from '@/stores/auth';
import { useSettingsStore } from '@/stores/settings';
import { getApplicationSettings, updateApplicationSettingsValue } from '@/lib/settings';
import {
    clearWebAuthnConfig,
    decryptToken,
    encryptToken,
    getUserAppLockState,
    isCorrectPinCode,
    saveWebAuthnConfig,
} from '@/lib/userstate';
import { isWebAuthnCompletelySupported, registerWebAuthnCredential } from '@/lib/webauthn';
import '@/styles/legacy/settings-pages.scss';

export function ApplicationLockSettingsPage() {
    const user = useAuthStore((state) => state.user);
    const appLocked = useSettingsStore((state) => state.appLocked);
    const setAppLocked = useSettingsStore((state) => state.setAppLocked);
    const [pin, setPin] = useState('');
    const [webAuthnSupported, setWebAuthnSupported] = useState(false);
    const [webAuthnEnabled, setWebAuthnEnabled] = useState(() => getApplicationSettings().applicationLockWebAuthn);

    useEffect(() => {
        void isWebAuthnCompletelySupported().then(setWebAuthnSupported);
    }, []);

    function setPinValue(value: string): void {
        setPin(value.replace(/\D/g, '').slice(0, 6));
    }

    function applyLock(): void {
        if (pin.length !== 6) {
            showSnackbarMessage('Please enter a 6-digit PIN code');
            return;
        }

        if (!appLocked) {
            const username = user?.username;
            if (!username) {
                showSnackbarMessage('Unable to enable application lock without a signed-in user');
                return;
            }

            try {
                encryptToken(username, pin);
                updateApplicationSettingsValue('applicationLock', true);
                setAppLocked(true);
                clearWebAuthnConfig();
                updateApplicationSettingsValue('applicationLockWebAuthn', false);
                setWebAuthnEnabled(false);
                setPin('');
                showSnackbarMessage('Application lock enabled');
            } catch {
                showSnackbarMessage('Failed to enable application lock');
            }
            return;
        }

        if (!isCorrectPinCode(pin)) {
            showSnackbarMessage('Incorrect PIN code');
            return;
        }

        try {
            decryptToken();
            updateApplicationSettingsValue('applicationLock', false);
            setAppLocked(false);
            clearWebAuthnConfig();
            updateApplicationSettingsValue('applicationLockWebAuthn', false);
            setWebAuthnEnabled(false);
            setPin('');
            showSnackbarMessage('Application lock disabled');
        } catch {
            showSnackbarMessage('Failed to disable application lock');
        }
    }

    async function toggleWebAuthn(enabled: boolean): Promise<void> {
        if (!enabled) {
            clearWebAuthnConfig();
            updateApplicationSettingsValue('applicationLockWebAuthn', false);
            setWebAuthnEnabled(false);
            return;
        }

        const lockState = getUserAppLockState();
        if (!lockState || !user) {
            showSnackbarMessage('Enable application lock first');
            return;
        }

        try {
            const credential = await registerWebAuthnCredential(lockState, user);
            saveWebAuthnConfig(credential.id);
            updateApplicationSettingsValue('applicationLockWebAuthn', true);
            setWebAuthnEnabled(true);
            showSnackbarMessage('WebAuthn enabled');
        } catch {
            showSnackbarMessage('WebAuthn registration failed or was cancelled');
        }
    }

    return (
        <SettingCard title="Application Lock">
            <div className="folio-panel__body text-body-large text-medium-emphasis">
                {appLocked ? 'Application lock has been enabled' : 'Application lock is not enabled'}
            </div>

            <hr className="folio-divider" />

            <div className="setting-item-group">
                <SettingRow label="Status">
                    <SettingSwitch checked={appLocked} onChange={() => applyLock()} />
                </SettingRow>
                <SettingRow label={appLocked ? 'Current PIN Code (to disable)' : 'New PIN Code'} controlWidth="24rem">
                    <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        className="folio-input"
                        placeholder="6-digit PIN code"
                        autoComplete="off"
                        value={pin}
                        onChange={(event) => setPinValue(event.target.value)}
                    />
                </SettingRow>
                {appLocked && webAuthnSupported && (
                    <SettingRow label="Unlock with WebAuthn">
                        <SettingSwitch checked={webAuthnEnabled} onChange={(value) => void toggleWebAuthn(value)} />
                    </SettingRow>
                )}
            </div>

            <hr className="folio-divider" />

            <div className="folio-panel__body text-body-medium text-medium-emphasis">
                The PIN code encrypts your locally stored access token. You must enter it after restarting the app. If you lose it, log out and sign in again.
            </div>

            <div className="setting-item__footer">
                <button type="button" className="folio-btn folio-btn--primary" disabled={pin.length !== 6} onClick={applyLock}>
                    {appLocked ? 'Disable Application Lock' : 'Enable Application Lock'}
                </button>
            </div>
        </SettingCard>
    );
}
