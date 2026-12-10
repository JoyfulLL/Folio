import { useEffect, useRef, useState } from 'react';
import { recognizeReceiptImage } from '@/api/llm';
import type { RecognizedTransactionResponse } from '@/models/large_language_model';
import { SUPPORTED_IMAGE_EXTENSIONS } from '@/consts/file';
import type { Coordinate } from '@/core/coordinate';
import { t } from '@/locales/t';
import { MdiIcon } from '@/app/mdi-icon';
import { mdiClose, mdiCheck, mdiMinus, mdiPlus, mdiContentPaste } from '@mdi/js';
import { MobileSheet, SheetButton, SheetLink, SheetPageContent, SheetToolbar } from './mobile-sheet';
import { RealTileMap } from '@/features/mobile/real-tile-map';

/* ------------------------------------------------------------------ */
/* AIImageRecognitionSheet                                             */
/* ------------------------------------------------------------------ */

export interface AIImageRecognitionResult {
    response: RecognizedTransactionResponse;
    imageFile: File;
}

export interface AIImageRecognitionSheetProps {
    show: boolean;
    onClose: () => void;
    onRecognized: (result: AIImageRecognitionResult) => void;
}

export function AIImageRecognitionSheet({ show, onClose, onRecognized }: AIImageRecognitionSheetProps) {
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imageSrc, setImageSrc] = useState<string | undefined>(undefined);
    const [loading, setLoading] = useState(false);
    const [recognizing, setRecognizing] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    function reset(): void {
        setImageFile(null);
        setImageSrc(undefined);
        setLoading(false);
        setRecognizing(false);
    }

    useEffect(() => {
        if (show) reset();
        return () => {
            if (imageSrc) URL.revokeObjectURL(imageSrc);
        };
    }, [show]);

    function openImage(event: React.ChangeEvent<HTMLInputElement>): void {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setLoading(true);
        const url = URL.createObjectURL(file);
        setImageSrc(url);
        setImageFile(file);
        setLoading(false);
    }

    async function confirm(): Promise<void> {
        if (loading || recognizing || !imageFile) return;
        setRecognizing(true);
        try {
            const response = await recognizeReceiptImage(imageFile);
            setRecognizing(false);
            onRecognized({ response, imageFile });
            onClose();
        } catch {
            setRecognizing(false);
        }
    }

    return (
        <MobileSheet show={show} onClose={onClose} dismissable={!loading && !recognizing} style={{ height: 'auto' }}>
            <SheetToolbar
                left={<SheetLink icon={mdiClose} disabled={loading || recognizing} ariaLabel={t('Cancel')} onClick={onClose} />}
                right={<SheetButton icon={mdiCheck} fill round disabled={loading || recognizing || !imageFile} ariaLabel={t('Confirm')} onClick={() => void confirm()} />}
            />
            <SheetPageContent className="no-margin-vertical no-padding-vertical">
                <div className="ai-image-container" onClick={() => { if (!loading && !recognizing) inputRef.current?.click(); }}>
                    {imageSrc ? (
                        <img src={imageSrc} alt="" />
                    ) : (
                        <div className="ai-image-placeholder">
                            {loading ? (
                                <span>{t('Loading image...')}</span>
                            ) : (
                                <div>
                                    <span>{t('Click here to select a receipt or transaction image')}</span>
                                    <small>{t('Uploaded image and personal data will be sent to the large language model, please be aware of potential privacy risks.')}</small>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                <input
                    ref={inputRef}
                    type="file"
                    style={{ display: 'none' }}
                    accept={`${SUPPORTED_IMAGE_EXTENSIONS};capture=camera`}
                    onChange={openImage}
                />
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* AITextRecognitionSheet                                              */
/* ------------------------------------------------------------------ */

export interface AITextRecognitionSheetProps {
    show: boolean;
    onClose: () => void;
    initialText?: string;
    onConfirm: (text: string) => void;
}

export function AITextRecognitionSheet({ show, onClose, initialText, onConfirm }: AITextRecognitionSheetProps) {
    const [text, setText] = useState('');
    const [showPaste, setShowPaste] = useState(false);

    useEffect(() => {
        if (show) {
            setText(initialText ?? '');
        }
    }, [show, initialText]);

    async function paste(): Promise<void> {
        setShowPaste(false);
        try {
            const value = await navigator.clipboard.readText();
            if (value.trim()) setText(value);
        } catch {
            // Clipboard permission denied.
        }
    }

    function confirm(): void {
        if (!text) return;
        onConfirm(text);
        onClose();
    }

    return (
        <MobileSheet show={show} onClose={onClose} style={{ height: 'auto' }}>
            <SheetToolbar
                left={<SheetLink icon={mdiClose} ariaLabel={t('Cancel')} onClick={onClose} />}
                center={
                    <div className="clipboard-paste-toolbar" aria-label={t('Paste')} onClick={() => setShowPaste(true)}>
                        <MdiIcon path={mdiContentPaste} size={18} />
                    </div>
                }
                right={<SheetButton icon={mdiCheck} fill round disabled={!text} ariaLabel={t('Confirm')} onClick={confirm} />}
            />
            {showPaste && (
                <div className="numpad-paste-popover" style={{ top: 60, left: 60 }}>
                    <button type="button" onClick={() => void paste()}>{t('Paste')}</button>
                </div>
            )}
            <SheetPageContent className="margin-top">
                <div className="sheet-padding">
                    <textarea
                        className="ai-text-input"
                        placeholder={t('Click here to paste a transaction description')}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                    />
                    <div className="sheet-hint text-align-center">
                        <small>{t('Uploaded text and personal data will be sent to the large language model, please be aware of potential privacy risks.')}</small>
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* MapSheet — coordinate viewer / picker                               */
/* ------------------------------------------------------------------ */

export interface MapSheetProps {
    show: boolean;
    onClose: () => void;
    value?: Coordinate;
    onConfirm?: (value: Coordinate | undefined) => void;
    readonly?: boolean;
    setGeoLocationByClickMap?: boolean;
    onSetGeoLocationByClickMapChange?: (value: boolean) => void;
    mapSupported?: boolean;
    mapDependencyLoaded?: boolean;
}

export function MapSheet({
    show, onClose, value, onConfirm, readonly, setGeoLocationByClickMap, onSetGeoLocationByClickMapChange,
    mapSupported = true, mapDependencyLoaded = true,
}: MapSheetProps) {
    const [zoom, setZoom] = useState(12);
    const minZoom = 2;
    const maxZoom = 18;
    const hasError = !mapSupported || !mapDependencyLoaded;

    return (
        <MobileSheet show={show} onClose={onClose} className="map-sheet" style={{ height: 'auto' }}>
            <SheetToolbar
                left={
                    <>
                        <SheetLink icon={mdiMinus} disabled={zoom <= minZoom} ariaLabel={t('Zoom out')} onClick={() => setZoom((current) => Math.max(minZoom, current - 1))} />
                        <SheetLink icon={mdiPlus} disabled={zoom >= maxZoom} ariaLabel={t('Zoom in')} onClick={() => setZoom((current) => Math.min(maxZoom, current + 1))} />
                    </>
                }
                right={
                    !readonly && (
                        <SheetLink
                            text={setGeoLocationByClickMap ? t('Disable Click to Set Location') : t('Enable Click to Set Location')}
                            onClick={() => onSetGeoLocationByClickMapChange?.(!setGeoLocationByClickMap)}
                        />
                    )
                }
            />
            <SheetPageContent className="no-margin no-padding">
                {hasError ? (
                    <div className="map-sheet-error">
                        <div className="ebk-sheet-title">
                            <b>{!mapSupported ? t('Unsupported Map Provider') : t('Cannot Initialize Map')}</b>
                        </div>
                        <p className="sheet-hint">{t("Please refresh the page and try again. If the error persists, ensure that the server's map settings are correctly configured.")}</p>
                        <div className="sheet-cancel-row"><SheetLink text={t('Close')} onClick={onClose} /></div>
                    </div>
                ) : (
                    <RealTileMap
                        className="map-sheet-canvas"
                        value={value}
                        readonly={readonly}
                        zoom={zoom}
                        minZoom={minZoom}
                        maxZoom={maxZoom}
                        onZoomChange={setZoom}
                        onChange={setGeoLocationByClickMap && !readonly ? (coordinate) => onConfirm?.(coordinate) : undefined}
                    />
                )}
            </SheetPageContent>
        </MobileSheet>
    );
}
