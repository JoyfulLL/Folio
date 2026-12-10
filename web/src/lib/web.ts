export function getBasePath(): string {
    if (typeof window === 'undefined') {
        return '';
    }

    const path = window.location.pathname;
    const lastSlashIndex = path.lastIndexOf('/');

    if (lastSlashIndex < 0) {
        return path;
    }

    return path.substring(0, lastSlashIndex);
}

const backendAssetPathPrefixes = ['/avatar/', '/pictures/', '/icons/', '/qrcode/'] as const;

export function resolveBackendAssetUrl(url: string): string {
    if (!url || typeof window === 'undefined') {
        return url;
    }

    let parsed: URL;

    try {
        parsed = new URL(url, window.location.href);
    } catch {
        return url;
    }

    const basePath = getBasePath();
    const alreadyPrefixed = !!basePath && parsed.pathname.startsWith(`${basePath}/`);
    const normalizedPath = alreadyPrefixed ? parsed.pathname.slice(basePath.length) : parsed.pathname;
    const isBackendAsset = backendAssetPathPrefixes.some(prefix => normalizedPath.startsWith(prefix));

    if (!isBackendAsset || alreadyPrefixed) {
        return url;
    }

    if (parsed.origin !== window.location.origin && !parsed.searchParams.has('token')) {
        return url;
    }

    return `${basePath}${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function navigateToHomePage(type: 'desktop' | 'mobile'): void {
    if (__FOLIO_IS_PRODUCTION__) {
        window.location.replace(`${type}#/`);
    } else {
        window.location.replace(`${type}.html#/`);
    }
}
