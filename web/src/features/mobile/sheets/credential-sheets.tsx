import { useEffect, useState } from 'react';
import { t } from '@/locales/t';
import {
    MobileSheet,
    SheetButton,
    SheetLink,
    SheetList,
    SheetListItem,
    SheetPageContent,
    SheetTitle,
} from './mobile-sheet';

/* ------------------------------------------------------------------ */
/* PinCodeInputSheet — 6-digit secure pin                              */
/* ------------------------------------------------------------------ */

export interface PinCodeInputSheetProps {
    show: boolean;
    onClose: () => void;
    value?: string;
    onConfirm: (value: string) => void;
    title?: string;
    hint?: string;
    confirmDisabled?: boolean;
}

export function PinCodeInputSheet({ show, onClose, onConfirm, title, hint, confirmDisabled }: PinCodeInputSheetProps) {
    const [pin, setPin] = useState('');

    useEffect(() => {
        if (show) {
            setPin('');
        }
    }, [show]);

    const valid = pin.length === 6;

    function confirm(): void {
        if (!valid || confirmDisabled) return;
        onConfirm(pin);
    }

    return (
        <MobileSheet show={show} onClose={onClose} style={{ height: 'auto' }}>
            <SheetPageContent className="margin-top no-padding-top">
                <div className="sheet-padding">
                    <div className="display-flex justify-content-space-between align-items-center">
                        <SheetTitle>{title ?? ''}</SheetTitle>
                    </div>
                    <p className="sheet-hint">{hint}</p>
                    <SheetList className="no-margin">
                        <SheetListItem
                            title={
                                <input
                                    className="pin-code-input"
                                    type="password"
                                    inputMode="numeric"
                                    maxLength={6}
                                    value={pin}
                                    aria-label="PIN"
                                    onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
                                    onKeyDown={(event) => { if (event.key === 'Enter') confirm(); }}
                                />
                            }
                        />
                    </SheetList>
                    <SheetButton large fill text={t('Continue')} disabled={!valid || confirmDisabled} onClick={confirm} className="sheet-gap-top" />
                    <div className="sheet-cancel-row"><SheetLink text={t('Cancel')} onClick={onClose} /></div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* PasscodeInputSheet                                                  */
/* ------------------------------------------------------------------ */

export interface PasscodeInputSheetProps {
    show: boolean;
    onClose: () => void;
    value: string;
    onConfirm: (value: string) => void;
    title?: string;
    hint?: string;
    confirmDisabled?: boolean;
    cancelDisabled?: boolean;
    children?: React.ReactNode;
}

export function PasscodeInputSheet({
    show, onClose, onConfirm, title, hint, confirmDisabled, cancelDisabled, children,
}: PasscodeInputSheetProps) {
    const [passcode, setPasscode] = useState('');

    useEffect(() => {
        if (show) setPasscode('');
    }, [show]);

    function confirm(): void {
        if (!passcode || confirmDisabled) return;
        onConfirm(passcode);
    }

    return (
        <MobileSheet show={show} onClose={onClose} style={{ height: 'auto' }}>
            <SheetPageContent className="margin-top no-padding-top">
                <div className="sheet-padding">
                    <div className="display-flex justify-content-space-between align-items-center">
                        {title && <SheetTitle>{title}</SheetTitle>}
                    </div>
                    {hint && <p className="sheet-hint">{hint}</p>}
                    {children}
                    <SheetList className="no-margin">
                        <SheetListItem
                            title={
                                <input
                                    className="credential-input"
                                    type="number"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    placeholder={t('Passcode')}
                                    value={passcode}
                                    onChange={(event) => setPasscode(event.target.value)}
                                    onKeyDown={(event) => { if (event.key === 'Enter') confirm(); }}
                                />
                            }
                        />
                    </SheetList>
                    <SheetButton large fill text={t('Continue')} disabled={!passcode || confirmDisabled} onClick={confirm} className="sheet-gap-top" />
                    <div className="sheet-cancel-row">
                        <SheetLink text={t('Cancel')} disabled={cancelDisabled} onClick={onClose} />
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* PasswordInputSheet                                                  */
/* ------------------------------------------------------------------ */

export interface PasswordInputSheetProps {
    show: boolean;
    onClose: () => void;
    value: string;
    onConfirm: (value: string) => void;
    title?: string;
    hint?: string;
    color?: string;
    confirmDisabled?: boolean;
    cancelDisabled?: boolean;
    children?: React.ReactNode;
}

export function PasswordInputSheet({
    show, onClose, onConfirm, title, hint, color, confirmDisabled, cancelDisabled, children,
}: PasswordInputSheetProps) {
    const [password, setPassword] = useState('');

    useEffect(() => {
        if (show) setPassword('');
    }, [show]);

    function confirm(): void {
        if (!password || confirmDisabled) return;
        onConfirm(password);
    }

    return (
        <MobileSheet show={show} onClose={onClose} style={{ height: 'auto' }}>
            <SheetPageContent className="margin-top no-padding-top">
                <div className="sheet-padding">
                    <div className="display-flex justify-content-space-between align-items-center">
                        {title && <SheetTitle>{title}</SheetTitle>}
                    </div>
                    {hint && <p className="sheet-hint">{hint}</p>}
                    {children}
                    <SheetList className="no-margin">
                        <SheetListItem
                            title={
                                <input
                                    className="credential-input"
                                    type="password"
                                    autoComplete="current-password"
                                    placeholder={t('Current Password')}
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    onKeyDown={(event) => { if (event.key === 'Enter') confirm(); }}
                                />
                            }
                        />
                    </SheetList>
                    <SheetButton
                        large
                        fill
                        text={t('Confirm')}
                        color={color}
                        disabled={!password || confirmDisabled}
                        onClick={confirm}
                        className="sheet-gap-top"
                    />
                    <div className="sheet-cancel-row">
                        <SheetLink text={t('Cancel')} disabled={cancelDisabled} onClick={onClose} />
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}
