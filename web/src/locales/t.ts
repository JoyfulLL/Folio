/**
 * Lightweight React translation helper for the Framework7 mobile sheet ports.
 *
 * The original Vue app translates every label through `useI18n().tt(key, params)`.
 * The React app currently renders English literals, so this helper reads the
 * bundled English locale JSON directly: dotted-key lookup, `{param}`
 * interpolation and graceful fallback to the key itself. It mirrors the small
 * subset of `tt`/`ti` the sheets rely on.
 */
import enMessages from '@/locales/en.json';

type MessageMap = Record<string, unknown>;

const LANGUAGE_PREVIEW_KEY = 'folio-language-preview';

interface LanguagePreview {
    messages: MessageMap;
    direction: 'ltr' | 'rtl';
}

function readLanguagePreview(): LanguagePreview | undefined {
    try {
        if (typeof sessionStorage === 'undefined') return undefined;
        const raw = sessionStorage.getItem(LANGUAGE_PREVIEW_KEY);
        if (!raw) return undefined;
        const parsed = JSON.parse(raw) as LanguagePreview;
        if (!parsed.messages || typeof parsed.messages !== 'object') return undefined;
        return parsed;
    } catch {
        return undefined;
    }
}

function writeLanguagePreview(preview: LanguagePreview | undefined): void {
    try {
        if (typeof sessionStorage === 'undefined') return;
        if (preview) {
            sessionStorage.setItem(LANGUAGE_PREVIEW_KEY, JSON.stringify(preview));
        } else {
            sessionStorage.removeItem(LANGUAGE_PREVIEW_KEY);
        }
    } catch {
        // Session storage may be unavailable; preview then lasts until reload.
    }
}

const preview = readLanguagePreview();
const messages: MessageMap = (preview?.messages ?? enMessages) as MessageMap;

if (preview?.direction && typeof document !== 'undefined') {
    document.documentElement.dir = preview.direction;
}

export function getLanguageConfigurationJson(): string {
    return JSON.stringify(messages, null, 2);
}

export function getLanguageDirection(): 'ltr' | 'rtl' {
    return preview?.direction ?? 'ltr';
}

export function hasLanguagePreview(): boolean {
    return !!preview;
}

/** Applies a temporary, session-only language configuration and reloads the page. */
export function applyLanguagePreview(json: string, direction: 'ltr' | 'rtl'): void {
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Language configuration must be a JSON object');
    }
    writeLanguagePreview({ messages: parsed as MessageMap, direction });
    window.location.reload();
}

/** Restores the built-in language configuration and reloads the page. */
export function restoreLanguagePreview(): void {
    writeLanguagePreview(undefined);
    window.location.reload();
}

function lookup(key: string): string | undefined {
    if (!key) {
        return undefined;
    }

    let current: unknown = messages;
    for (const part of key.split('.')) {
        if (!current || typeof current !== 'object') {
            return undefined;
        }
        current = (current as MessageMap)[part];
    }

    return typeof current === 'string' ? current : undefined;
}

/** Translate a locale key, interpolating `{param}` placeholders. */
export function t(key: string, params?: Record<string, string | number>): string {
    const template = lookup(key) ?? key;

    if (!params) {
        return template;
    }

    return template.replace(/\{(\w+)\}/g, (match, name: string) => {
        const value = params[name];
        return value === undefined ? match : String(value);
    });
}

/** Vue's `ti(text, isTranslate)` equivalent: translate only when asked. */
export function ti(text: string | undefined | null, translate?: boolean): string {
    if (text === undefined || text === null) {
        return '';
    }
    return translate ? t(text) : text;
}

/** Format a localized "start – end" range. */
export function formatRange(start: string, end: string): string {
    return t('format.misc.startEndRange', { start, end });
}
