package locales

// DefaultLanguage represents the default language
var DefaultLanguage = en

// AllLanguages represents all the supported language
// To add new languages, please refer to https://ezbookkeeping.mayswind.net/translating
var AllLanguages = map[string]*LocaleInfo{
	"en": {
		Content: en,
	},
	"es": {
		Content: es,
	},
	"fr": {
		Content: fr,
	},
	"ja": {
		Content: ja,
	},
	"zh-Hans": {
		Content: zhHans,
	},
	"zh-Hant": {
		Content: zhHant,
	},
}