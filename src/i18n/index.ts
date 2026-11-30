import { AS_DICTIONARY } from './dictionaries/as';
import { BN_DICTIONARY } from './dictionaries/bn';
import { EN_DICTIONARY } from './dictionaries/en';
import { HI_DICTIONARY } from './dictionaries/hi';
import { MR_DICTIONARY } from './dictionaries/mr';
import { TE_DICTIONARY } from './dictionaries/te';
import type { LanguageOption, TranslationDictionary, UiLanguage } from './types';

export type { UiLanguage, LanguageOption, TranslationDictionary } from './types';

export const SUPPORTED_LANGUAGES: readonly UiLanguage[] = [
  'en',
  'hi',
  'te',
  'as',
  'bn',
  'mr',
] as const;

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', shortLabel: 'EN' },
  { code: 'hi', nativeName: 'हिंदी', englishName: 'Hindi', shortLabel: 'हिं' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', shortLabel: 'తె' },
  { code: 'as', nativeName: 'অসমীয়া', englishName: 'Assamese', shortLabel: 'অ' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', shortLabel: 'বাং' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', shortLabel: 'म' },
];

export const TRANSLATIONS: Record<UiLanguage, TranslationDictionary> = {
  en: EN_DICTIONARY,
  hi: HI_DICTIONARY,
  te: TE_DICTIONARY,
  as: AS_DICTIONARY,
  bn: BN_DICTIONARY,
  mr: MR_DICTIONARY,
};

export function isSupportedUiLanguage(value: string | null | undefined): value is UiLanguage {
  return (
    value === 'en' ||
    value === 'hi' ||
    value === 'te' ||
    value === 'as' ||
    value === 'bn' ||
    value === 'mr'
  );
}

export function getTranslation(language: UiLanguage): TranslationDictionary {
  return TRANSLATIONS[language] ?? EN_DICTIONARY;
}

export function getScriptFontClass(language: UiLanguage): string {
  switch (language) {
    case 'hi':
    case 'mr':
      return 'font-hi';
    case 'te':
      return 'font-te';
    case 'as':
    case 'bn':
      return 'font-bn';
    default:
      return '';
  }
}
