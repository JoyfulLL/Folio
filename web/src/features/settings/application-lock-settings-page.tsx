import { useState } from 'react';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSwitch } from '@/features/settings/settings-controls';
import '@/styles/legacy/settings-pages.scss';

interface ApplicationLockForm {
    enabled: boolean;
    pin: string;
    lockOnLaunch: boolean;
}

const INITIAL_FORM: ApplicationLockForm = {
    enabled: false,
    pin: '',
    lockOnLaunch: false,
};

export function ApplicationLockSettingsPage() {
    const [form, setForm] = useState<ApplicationLockForm>({ ...INITIAL_FORM });
    const [savedForm, setSavedForm] = useState<ApplicationLockForm>({ ...INITIAL_FORM });

    const changed = JSON.stringify(form) !== JSON.stringify(savedForm);
    const pinComplete = form.pin.length === 6;
    const saveDisabled = !changed || (form.enabled && !pinComplete);

    function setField<K extends keyof ApplicationLockForm>(field: K, value: ApplicationLockForm[K]): void {
        setForm((current) => ({ ...current, [field]: value }));
    }

    function setPin(value: string): void {
        setField('pin', value.replace(/\D/g, '').slice(0, 6));
    }

    function save(): void {
        if (form.enabled && !pinComplete) {
            showSnackbarMessage('Please enter a 6-digit PIN code');
            return;
        }

        setSavedForm({ ...form });
        showSnackbarMessage('Application lock settings saved');
    }

    function reset(): void {
        setForm({ ...savedForm });
    }

    return (
        <SettingCard title="Application Lock">
            <div className="folio-panel__body text-body-large text-medium-emphasis">
                {form.enabled ? 'Application lock has been enabled' : 'Application lock is not enabled'}
            </div>

            <hr className="folio-divider" />

            <div className="setting-item-group">
                <SettingRow label="Enable Application Lock">
                    <SettingSwitch checked={form.enabled} onChange={(value) => setField('enabled', value)} />
                </SettingRow>
                <SettingRow label="Unlock PIN Code" controlWidth="24rem">
                    <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        className="folio-input"
                        placeholder="6-digit PIN code"
                        autoComplete="off"
                        value={form.pin}
                        onChange={(event) => setPin(event.target.value)}
                    />
                </SettingRow>
                <SettingRow label="Lock on Application Launch">
                    <SettingSwitch checked={form.lockOnLaunch} onChange={(value) => setField('lockOnLaunch', value)} />
                </SettingRow>
            </div>

            <hr className="folio-divider" />

            <div className="folio-panel__body text-body-medium text-medium-emphasis">
                The PIN code encrypts your local data, so you need to enter it every time you open this app. If this PIN code is lost, you will need to log in again.
            </div>

            <div className="setting-item__footer">
                <button type="button" className="folio-btn folio-btn--primary" disabled={saveDisabled} onClick={save}>
                    Save
                </button>
                <button type="button" className="folio-btn folio-btn--tonal" onClick={reset}>
                    Reset
                </button>
            </div>
        </SettingCard>
    );
}
