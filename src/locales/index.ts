export interface LanguageInfo {
    readonly name: string;
    readonly displayName: string;
    readonly alternativeLanguageTag: string;
    readonly aliases?: string[];
    readonly textDirection: 'ltr' | 'rtl';
}

export interface LanguageOption {
    readonly languageTag: string;
    readonly displayName: string;
    readonly nativeDisplayName: string;
}

export const DEFAULT_LANGUAGE: string = 'en';

// To add new languages, add an entry here and a matching locale file in ./locales
export const ALL_LANGUAGES: Record<string, LanguageInfo> = {
    'de': {
        name: 'German',
        displayName: 'Deutsch',
        alternativeLanguageTag: 'de-DE',
        textDirection: 'ltr'
    },
    'el': {
        name: 'Greek',
        displayName: 'Ελληνικά',
        alternativeLanguageTag: 'el-GR',
        textDirection: 'ltr'
    },
    'en': {
        name: 'English',
        displayName: 'English',
        alternativeLanguageTag: 'en-US',
        textDirection: 'ltr'
    },
    'es': {
        name: 'Spanish',
        displayName: 'Español',
        alternativeLanguageTag: 'es-ES',
        textDirection: 'ltr'
    },
    'fr': {
        name: 'French',
        displayName: 'Français',
        alternativeLanguageTag: 'fr-FR',
        textDirection: 'ltr'
    },
    'hi': {
        name: 'Hindi',
        displayName: 'हिन्दी',
        alternativeLanguageTag: 'hi-IN',
        textDirection: 'ltr'
    },
    'it': {
        name: 'Italian',
        displayName: 'Italiano',
        alternativeLanguageTag: 'it-IT',
        textDirection: 'ltr'
    },
    'ja': {
        name: 'Japanese',
        displayName: '日本語',
        alternativeLanguageTag: 'ja-JP',
        textDirection: 'ltr'
    },
    'kn': {
        name: 'Kannada',
        displayName: 'ಕನ್ನಡ',
        alternativeLanguageTag: 'kn-IN',
        textDirection: 'ltr'
    },
    'ko': {
        name: 'Korean',
        displayName: '한국어',
        alternativeLanguageTag: 'ko-KR',
        textDirection: 'ltr'
    },
    'nl': {
        name: 'Dutch',
        displayName: 'Nederlands',
        alternativeLanguageTag: 'nl-NL',
        textDirection: 'ltr'
    },
    'pl': {
        name: 'Polish',
        displayName: 'Polski',
        alternativeLanguageTag: 'pl-PL',
        textDirection: 'ltr'
    },
    'pt-BR': {
        name: 'Portuguese (Brazil)',
        displayName: 'Português (Brasil)',
        alternativeLanguageTag: 'pt-BR',
        textDirection: 'ltr'
    },
    'ro': {
        name: 'Romanian',
        displayName: 'Română',
        alternativeLanguageTag: 'ro-RO',
        textDirection: 'ltr'
    },
    'ru': {
        name: 'Russian',
        displayName: 'Русский',
        alternativeLanguageTag: 'ru-RU',
        textDirection: 'ltr'
    },
    'sk': {
        name: 'Slovak',
        displayName: 'Slovenčina',
        alternativeLanguageTag: 'sk-SK',
        textDirection: 'ltr'
    },
    'sl': {
        name: 'Slovenian',
        displayName: 'Slovenščina',
        alternativeLanguageTag: 'sl-SI',
        textDirection: 'ltr'
    },
    'ta': {
        name: 'Tamil',
        displayName: 'தமிழ்',
        alternativeLanguageTag: 'ta-IN',
        textDirection: 'ltr'
    },
    'th': {
        name: 'Thai',
        displayName: 'ภาษาไทย',
        alternativeLanguageTag: 'th-TH',
        textDirection: 'ltr'
    },
    'tr': {
        name: 'Turkish',
        displayName: 'Türkçe',
        alternativeLanguageTag: 'tr-TR',
        textDirection: 'ltr'
    },
    'uk': {
        name: 'Ukrainian',
        displayName: 'Українська',
        alternativeLanguageTag: 'uk-UA',
        textDirection: 'ltr'
    },
    'vi': {
        name: 'Vietnamese',
        displayName: 'Tiếng Việt',
        alternativeLanguageTag: 'vi-VN',
        textDirection: 'ltr'
    },
    'zh-Hans': {
        name: 'Chinese (Simplified)',
        displayName: '中文 (简体)',
        alternativeLanguageTag: 'zh-CN',
        aliases: ['zh-CHS', 'zh-CN', 'zh-SG'],
        textDirection: 'ltr'
    },
    'zh-Hant': {
        name: 'Chinese (Traditional)',
        displayName: '中文 (繁體)',
        alternativeLanguageTag: 'zh-TW',
        aliases: ['zh-CHT', 'zh-TW', 'zh-HK', 'zh-MO'],
        textDirection: 'ltr'
    }
};
