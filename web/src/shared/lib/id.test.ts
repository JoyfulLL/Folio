import { describe, expect, it } from 'vitest';
import { createClientSessionId } from './id';

describe('createClientSessionId', () => {
    it('returns a non-empty id using the native UUID API when available', () => {
        const id = createClientSessionId();

        expect(id.length).toBeGreaterThan(0);
    });

    it('falls back when crypto.randomUUID is unavailable', () => {
        const originalCrypto = globalThis.crypto;

        Object.defineProperty(globalThis, 'crypto', {
            configurable: true,
            value: {} as Crypto,
        });

        try {
            const id = createClientSessionId();

            expect(id).toMatch(/^[a-z0-9]+-[a-z0-9]+-[a-z0-9]+$/);
            expect(createClientSessionId()).not.toBe(id);
        } finally {
            Object.defineProperty(globalThis, 'crypto', {
                configurable: true,
                value: originalCrypto,
            });
        }
    });
});
