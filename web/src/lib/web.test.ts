import { afterEach, describe, expect, it, vi } from 'vitest';

import { getBasePath, resolveBackendAssetUrl } from './web';

describe('deployment path helpers', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('returns an empty base path at the domain root', () => {
        vi.stubGlobal('window', {
            location: {
                href: 'https://example.com/',
                origin: 'https://example.com',
                pathname: '/',
            },
        });

        expect(getBasePath()).toBe('');
    });

    it('returns the deployment subpath from the current pathname', () => {
        vi.stubGlobal('window', {
            location: {
                href: 'https://example.com/fo/#/account/list',
                origin: 'https://example.com',
                pathname: '/fo/',
            },
        });

        expect(getBasePath()).toBe('/fo');
    });

    it('adds the deployment subpath to same-origin backend asset urls', () => {
        vi.stubGlobal('window', {
            location: {
                href: 'https://example.com/fo/#/user/profile',
                origin: 'https://example.com',
                pathname: '/fo/',
            },
        });

        expect(resolveBackendAssetUrl('https://example.com/avatar/123.png?token=abc'))
            .toBe('/fo/avatar/123.png?token=abc');
        expect(resolveBackendAssetUrl('https://example.com/icons/456.png?token=abc'))
            .toBe('/fo/icons/456.png?token=abc');
    });

    it('keeps already-prefixed and external asset urls unchanged', () => {
        vi.stubGlobal('window', {
            location: {
                href: 'https://example.com/fo/#/transaction/list',
                origin: 'https://example.com',
                pathname: '/fo/',
            },
        });

        expect(resolveBackendAssetUrl('https://example.com/fo/pictures/789.png?token=abc'))
            .toBe('https://example.com/fo/pictures/789.png?token=abc');
        expect(resolveBackendAssetUrl('https://cdn.example.com/avatar/default.png'))
            .toBe('https://cdn.example.com/avatar/default.png');
    });
});
