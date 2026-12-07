import { useState } from 'react';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSwitch } from '@/features/settings/settings-controls';
import { ApiError } from '@/api/client';
import { updateUserProfile } from '@/api/users';
import { useAuthStore } from '@/stores/auth';
import '@/styles/legacy/settings-pages.scss';

const PASSCODE_SLOT_KEYS = ['passcode-slot-1', 'passcode-slot-2', 'passcode-slot-3', 'passcode-slot-4', 'passcode-slot-5', 'passcode-slot-6'];
const EMPTY_PASSCODE: string[] = ['', '', '', '', '', ''];

export function SecuritySettingsPage() {
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [saving, setSaving] = useState(false);
    const [passcodeEnabled, setPasscodeEnabled] = useState(false);
    const [passcode, setPasscode] = useState<string[]>([...EMPTY_PASSCODE]);

    const passwordDirty = currentPassword !== '' || newPassword !== '' || confirmPassword !== '';
    const passcodeComplete = passcode.every((digit) => digit !== '');

    async function savePassword(): Promise<void> {
        if (newPassword === '') {
            showSnackbarMessage('New password cannot be blank');
            return;
        }

        if (newPassword !== confirmPassword) {
            showSnackbarMessage('Password and password confirmation do not match');
            return;
        }

        if (saving) {
            return;
        }

        setSaving(true);

        try {
            const response = await updateUserProfile({
                oldPassword: currentPassword,
                password: newPassword,
            });

            if (response.newToken) {
                useAuthStore.setState({ token: response.newToken });
            }

            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            showSnackbarMessage('Password changed');
        } catch (error) {
            showSnackbarMessage(error instanceof ApiError ? error.errorMessage : 'Failed to change password');
        } finally {
            setSaving(false);
        }
    }

    function resetPassword(): void {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
    }

    function setPasscodeDigit(slot: number, value: string): void {
        const digit = value.replace(/\D/g, '').slice(-1);
        setPasscode((current) => current.map((item, index) => (index === slot ? digit : item)));
    }

    function togglePasscodeEnabled(value: boolean): void {
        setPasscodeEnabled(value);

        if (!value) {
            setPasscode([...EMPTY_PASSCODE]);
        }
    }

    function savePasscode(): void {
        if (!passcodeComplete) {
            showSnackbarMessage('Please enter all 6 digits of the passcode');
            return;
        }

        showSnackbarMessage('Login passcode updated');
    }

    return (
        <div className="flex flex-col gap-4">
            <SettingCard title="Change Password">
                <div className="folio-panel__body text-body-large text-medium-emphasis">
                    After changing the password, other devices will be logged out. Please use the new password to log in on other devices.
                </div>

                <hr className="folio-divider" />

                <div className="setting-item-group">
                    <SettingRow label="Current Password" controlWidth="24rem">
                        <input
                            type="password"
                            className="folio-input"
                            autoComplete="current-password"
                            placeholder="Current Password"
                            value={currentPassword}
                            onChange={(event) => setCurrentPassword(event.target.value)}
                        />
                    </SettingRow>
                    <SettingRow label="New Password" controlWidth="24rem">
                        <input
                            type="password"
                            className="folio-input"
                            autoComplete="new-password"
                            placeholder="New Password"
                            value={newPassword}
                            onChange={(event) => setNewPassword(event.target.value)}
                        />
                    </SettingRow>
                    <SettingRow label="Confirm Password" controlWidth="24rem">
                        <input
                            type="password"
                            className="folio-input"
                            autoComplete="new-password"
                            placeholder="Re-enter the password"
                            value={confirmPassword}
                            onChange={(event) => setConfirmPassword(event.target.value)}
                        />
                    </SettingRow>
                </div>

                <div className="setting-item__footer">
                    <button type="button" className="folio-btn folio-btn--primary" disabled={!passwordDirty || saving} onClick={savePassword}>
                        Save Changes
                    </button>
                    <button type="button" className="folio-btn folio-btn--tonal" onClick={resetPassword}>
                        Reset
                    </button>
                </div>
            </SettingCard>

            <SettingCard title="Login Passcode">
                <SettingRow label="Enable Login Passcode">
                    <SettingSwitch checked={passcodeEnabled} onChange={togglePasscodeEnabled} />
                </SettingRow>

                {passcodeEnabled && (
                    <>
                        <hr className="folio-divider" />

                        <div className="folio-panel__body flex flex-col gap-4">
                            <span className="text-body-large text-medium-emphasis">
                                Enter the 6-digit passcode used to unlock the application.
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {passcode.map((digit, index) => (
                                    <input
                                        key={PASSCODE_SLOT_KEYS[index]}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={1}
                                        className="folio-input pin-code-input"
                                        aria-label={`Passcode digit ${index + 1}`}
                                        value={digit}
                                        onChange={(event) => setPasscodeDigit(index, event.target.value)}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="setting-item__footer">
                            <button type="button" className="folio-btn folio-btn--primary" disabled={!passcodeComplete} onClick={savePasscode}>
                                Save
                            </button>
                        </div>
                    </>
                )}
            </SettingCard>
        </div>
    );
}
