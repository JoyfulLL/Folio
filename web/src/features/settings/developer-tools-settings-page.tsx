import { useEffect, useRef, useState } from 'react';
import { mdiContentSaveOutline, mdiFolderOpenOutline } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSelect } from '@/features/settings/settings-controls';
import { isLanguagePreviewEnabled } from '@/lib/server_settings';
import {
    applyLanguagePreview,
    getLanguageConfigurationJson,
    getLanguageDirection,
    hasLanguagePreview,
    restoreLanguagePreview,
} from '@/locales/t';

const DIRECTIONS = [
    { value: 'ltr', label: 'Left to right (LTR)' },
    { value: 'rtl', label: 'Right to left (RTL)' },
];

export function DeveloperToolsSettingsPage() {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [configuration, setConfiguration] = useState('');
    const [direction, setDirection] = useState<'ltr' | 'rtl'>('ltr');
    const [previewActive, setPreviewActive] = useState(false);

    useEffect(() => {
        setConfiguration(getLanguageConfigurationJson());
        setDirection(getLanguageDirection());
        setPreviewActive(hasLanguagePreview());
    }, []);

    function loadFile(): void {
        fileInputRef.current?.click();
    }

    async function handleFile(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            setConfiguration(await file.text());
            showSnackbarMessage('Language configuration loaded');
        } catch {
            showSnackbarMessage('Unable to load language configuration file');
        } finally {
            event.target.value = '';
        }
    }

    function saveFile(): void {
        const blob = new Blob([configuration], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'lang.json';
        anchor.click();
        URL.revokeObjectURL(url);
    }

    function apply(): void {
        try {
            applyLanguagePreview(configuration, direction);
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Unable to apply language preview');
        }
    }

    if (!isLanguagePreviewEnabled()) {
        return (
            <SettingCard title="Developer Options">
                <div className="folio-panel__body text-body-medium text-medium-emphasis">
                    Developer tools are not enabled on this server.
                </div>
            </SettingCard>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            <SettingCard title="Preview Language Configuration">
                <div className="folio-panel__body flex flex-col gap-4">
                    <div className="text-body-medium text-medium-emphasis">
                        This tool temporarily replaces the language configuration for the current tab session. The updated configuration only takes effect in the current tab session.
                    </div>

                    <SettingRow label="Text Direction" controlWidth="24rem">
                        <SettingSelect value={direction} options={DIRECTIONS} onChange={(value) => setDirection(value as 'ltr' | 'rtl')} />
                    </SettingRow>

                    <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                            <span className="text-body-large">Language Configuration</span>
                            <button type="button" className="folio-btn folio-btn--icon" aria-label="Load Language Configuration File" onClick={loadFile}>
                                <MdiIcon path={mdiFolderOpenOutline} size={20} />
                            </button>
                            <button type="button" className="folio-btn folio-btn--icon" aria-label="Save to File" onClick={saveFile}>
                                <MdiIcon path={mdiContentSaveOutline} size={20} />
                            </button>
                            <input ref={fileInputRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => void handleFile(event)} />
                        </div>
                        <textarea
                            className="folio-input h-96 w-full resize-none font-mono text-body-small"
                            aria-label="Language configuration JSON"
                            value={configuration}
                            onChange={(event) => setConfiguration(event.target.value)}
                        />
                        <span className="text-body-small text-medium-emphasis">
                            Paste a language JSON object or load a local file, then click Apply Preview. The JSON replaces the entire current language configuration.
                        </span>
                    </div>
                </div>
                <div className="setting-item__footer">
                    <button type="button" className="folio-btn folio-btn--primary" disabled={!configuration.trim()} onClick={apply}>Apply Preview</button>
                    <button type="button" className="folio-btn" disabled={!previewActive} onClick={restoreLanguagePreview}>Restore Built-in Language</button>
                </div>
            </SettingCard>
        </div>
    );
}
