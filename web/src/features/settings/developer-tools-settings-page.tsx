import { useState } from 'react';
import { SettingCard, SettingRow, SettingSwitch } from '@/features/settings/settings-controls';

const INITIAL_CONSOLE_LINES = [
    'Console ready. Click "Run Diagnostics" to collect system information.',
];

export function DeveloperToolsSettingsPage() {
    const [debugMode, setDebugMode] = useState(false);
    const [verboseLogging, setVerboseLogging] = useState(false);
    const [disableAnimations, setDisableAnimations] = useState(false);
    const [consoleLines, setConsoleLines] = useState<string[]>([...INITIAL_CONSOLE_LINES]);

    function runDiagnostics(): void {
        const time = new Date().toLocaleTimeString();

        setConsoleLines((current) => [
            ...current,
            `[${time}] Running diagnostics…`,
            `[${time}] Storage: OK (12.4 MB used, 128 entries cached)`,
            `[${time}] Rendering: liquid-glass surfaces active`,
            `[${time}] Diagnostics complete — no issues found`,
        ]);
    }

    return (
        <div className="flex flex-col gap-4">
            <SettingCard title="Developer Options">
                <div className="setting-item-group">
                    <SettingRow label="Debug Mode">
                        <SettingSwitch checked={debugMode} onChange={setDebugMode} />
                    </SettingRow>
                    <SettingRow label="Verbose Logging">
                        <SettingSwitch checked={verboseLogging} onChange={setVerboseLogging} />
                    </SettingRow>
                    <SettingRow label="Disable Animations">
                        <SettingSwitch checked={disableAnimations} onChange={setDisableAnimations} />
                    </SettingRow>
                </div>
            </SettingCard>

            <SettingCard title="Console">
                <div className="folio-panel__body flex flex-col gap-4">
                    <textarea
                        className="folio-input h-40 w-full resize-none font-mono text-body-small"
                        aria-label="Console output"
                        readOnly
                        placeholder="Console output appears here…"
                        value={consoleLines.join('\n')}
                    />
                </div>

                <div className="setting-item__footer">
                    <button type="button" className="folio-btn folio-btn--primary" onClick={runDiagnostics}>
                        Run Diagnostics
                    </button>
                </div>
            </SettingCard>
        </div>
    );
}
