import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const WEB_DIR = resolve(import.meta.dirname, '.');
const SRC_DIR = resolve(WEB_DIR, './src');
const PUBLIC_DIR = resolve(import.meta.dirname, '../public');
const BUILD_DIR = resolve(WEB_DIR, './dist');

function readCommitHash(): string {
    try {
        return execSync('git rev-parse --short HEAD', { cwd: WEB_DIR }).toString().trim();
    } catch {
        return '';
    }
}

const packageFile = JSON.parse(fs.readFileSync(resolve(WEB_DIR, './package.json'), { encoding: 'utf-8' }));
const licenseContent = fs.readFileSync(resolve(import.meta.dirname, '../LICENSE'), { encoding: 'utf-8' });
const contributorsFile = JSON.parse(fs.readFileSync(resolve(import.meta.dirname, '../contributors.json'), { encoding: 'utf-8' }));
const thirdPartyLicenseFile = JSON.parse(fs.readFileSync(resolve(import.meta.dirname, '../third-party-dependencies.json'), { encoding: 'utf-8' }));

const disableHeicDecoder = process.env['FOLIO_HEIC_DECODER'] === 'none';

const serverProxy = {
    '/server_settings.js': { target: 'http://127.0.0.1:8080/', changeOrigin: true },
    '/oauth2': { target: 'http://127.0.0.1:8080/', changeOrigin: true },
    '/api': {
        target: 'http://127.0.0.1:8080/',
        changeOrigin: true,
        // Source modules under src/api/ are also requested as /api/*.ts because
        // Vite's root is web/src. Let Vite serve those instead of proxying them.
        bypass(req) {
            if (/\.(?:ts|tsx)(?:\?|$)/.test(req.url ?? '')) {
                return req.url;
            }
        },
    },
    '/mcp': { target: 'http://127.0.0.1:8080/', changeOrigin: true },
    '/avatar': { target: 'http://127.0.0.1:8080/', changeOrigin: true },
    '/pictures': { target: 'http://127.0.0.1:8080/', changeOrigin: true },
    '/icons': { target: 'http://127.0.0.1:8080/', changeOrigin: true },
    '/qrcode': { target: 'http://127.0.0.1:8080/', changeOrigin: true },
    '/proxy': { target: 'http://127.0.0.1:8080/', changeOrigin: true },
    '/_AMapService': { target: 'http://127.0.0.1:8080/', changeOrigin: true },
};

export default defineConfig(() => ({
    root: SRC_DIR,
    publicDir: PUBLIC_DIR,
    base: './',
    define: {
        __FOLIO_IS_PRODUCTION__: process.env['NODE_ENV'] === 'production',
        __FOLIO_VERSION__: JSON.stringify(process.env['VERSION'] || packageFile.version),
        __FOLIO_BUILD_UNIX_TIME__: JSON.stringify(process.env['buildUnixTime'] || ''),
        __FOLIO_BUILD_COMMIT_HASH__: JSON.stringify(readCommitHash()),
        __FOLIO_CONTRIBUTORS__: JSON.stringify(contributorsFile),
        __FOLIO_LICENSE__: JSON.stringify(licenseContent),
        __FOLIO_THIRD_PARTY_LICENSES__: JSON.stringify(thirdPartyLicenseFile),
    },
    plugins: [react(), tailwindcss()],
    resolve: {
        alias: {
            '@': SRC_DIR,
            ...(disableHeicDecoder ? { 'heic-to/csp': resolve(SRC_DIR, 'lib/heic_decoder_stub.ts') } : {}),
        },
    },
    build: {
        target: ['chrome119', 'edge119', 'firefox128', 'safari16.4'],
        outDir: BUILD_DIR,
        emptyOutDir: true,
        sourcemap: false,
        rolldownOptions: {
            output: {
                assetFileNames: assetInfo => {
                    const fileExt = assetInfo.names[0]?.split('.').pop();

                    if (!fileExt) {
                        throw new Error('Invalid asset file name.');
                    }

                    let assetType = fileExt;

                    if (/png|jpe?g|gif|tiff|bmp|ico/i.test(fileExt)) {
                        assetType = 'img';
                    } else if (/ttf|woff|woff2|svg|eot/i.test(fileExt)) {
                        assetType = 'fonts';
                    }

                    return `${assetType}/[name]-[hash][extname]`;
                },
                chunkFileNames: 'js/[name]-[hash].js',
                entryFileNames: 'js/[name]-[hash].js',
            },
        },
    },
    server: {
        host: '0.0.0.0',
        port: 8082,
        strictPort: true,
        proxy: serverProxy,
    },
}));
