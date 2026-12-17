import { describe, expect, it } from 'vitest';

import { ALL_LANGUAGES, DEFAULT_LANGUAGE } from '@/locales/index.ts';
import { loadLocaleContent } from '@/locales/loader.ts';

describe('loadLocaleContent', () => {
    it('loads messages for every registered language', async () => {
        for (const languageKey of Object.keys(ALL_LANGUAGES)) {
            const messages = await loadLocaleContent(languageKey) as Record<string, unknown>;
            expect(messages).toBeTypeOf('object');
            expect(Object.keys(messages).length).toBeGreaterThan(0);
        }
    });

    it('resolves regional language tags to the matching locale file', async () => {
        const messages = await loadLocaleContent('zh-Hans') as Record<string, Record<string, string>>;
        expect(messages['language']?.['Chinese (Simplified)']).toBe('中文 (简体)');
    });

    it('caches loaded messages', async () => {
        const firstLoad = await loadLocaleContent(DEFAULT_LANGUAGE);
        const secondLoad = await loadLocaleContent(DEFAULT_LANGUAGE);
        expect(secondLoad).toBe(firstLoad);
    });

    it('rejects unsupported language keys', async () => {
        await expect(loadLocaleContent('not-a-language')).rejects.toThrow('Unsupported language');
    });
});
