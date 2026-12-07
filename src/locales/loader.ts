import { ALL_LANGUAGES } from './index.ts';

type LocaleModule = { default: object };
type LocaleLoader = () => Promise<LocaleModule>;

const localeModules = import.meta.glob<LocaleModule>('./*.json');

const localeLoaders: Record<string, LocaleLoader> = {};

for (const languageKey of Object.keys(ALL_LANGUAGES)) {
    const modulePath = `./${languageKey.replace(/-/g, '_')}.json`;
    const loader = localeModules[modulePath];

    if (!loader) {
        throw new Error(`Missing locale file for language ${languageKey}: ${modulePath}`);
    }

    localeLoaders[languageKey] = loader;
}

const localeContentCache = new Map<string, object>();
const pendingLocaleLoads = new Map<string, Promise<object>>();

export function loadLocaleContent(languageKey: string): Promise<object> {
    const cachedContent = localeContentCache.get(languageKey);

    if (cachedContent) {
        return Promise.resolve(cachedContent);
    }

    const pendingLoad = pendingLocaleLoads.get(languageKey);

    if (pendingLoad) {
        return pendingLoad;
    }

    const loader = localeLoaders[languageKey];

    if (!loader) {
        return Promise.reject(new Error(`Unsupported language: ${languageKey}`));
    }

    const loadPromise = loader().then(module => {
        const content = module.default;
        localeContentCache.set(languageKey, content);
        pendingLocaleLoads.delete(languageKey);
        return content;
    }).catch(error => {
        pendingLocaleLoads.delete(languageKey);
        throw error;
    });

    pendingLocaleLoads.set(languageKey, loadPromise);
    return loadPromise;
}
