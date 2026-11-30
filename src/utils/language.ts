import type { TranslationDictionary, UiLanguage } from '../i18n/types';
import type { DetectedLanguage } from '../types/portal';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const TELUGU_REGEX = /[\u0C00-\u0C7F]/;
const BENGALI_ASSAMESE_REGEX = /[\u0980-\u09FF]/;
const HINGLISH_REGEX = /\b(kya|aa raha|karun|hai|nahi|kaise|mein|kahan|kyun|mera|apna)\b/i;

export interface LanguageDetectionResult {
  code: DetectedLanguage;
  pillText: string;
  shortLabel: string;
}

export function mapUiLanguageToBackendLanguage(uiLang: UiLanguage): DetectedLanguage {
  if (uiLang === 'hi') return 'hi';
  return 'en';
}

export function detectInputLanguage(
  value: string,
  t?: TranslationDictionary,
  uiLanguage?: UiLanguage
): LanguageDetectionResult {
  const trimmed = value.trim();
  const labels = t?.languageLabels;
  const detectedPrefix = t?.hero.detectedPrefix ?? 'Detected script';

  if (!trimmed) {
    return {
      code: 'en',
      pillText: t?.hero.autoDetectPill ?? 'Input: Type your question simply',
      shortLabel: labels?.en ?? 'English',
    };
  }

  if (TELUGU_REGEX.test(trimmed)) {
    const label = labels?.te ?? 'తెలుగు (Telugu)';
    return {
      code: 'en',
      pillText: `${detectedPrefix}: ${label}`,
      shortLabel: label,
    };
  }

  if (BENGALI_ASSAMESE_REGEX.test(trimmed)) {
    const isAssamese = uiLanguage === 'as' || /[\u09F0\u09F1]/.test(trimmed);
    const label = isAssamese
      ? labels?.as ?? 'অসমীয়া (Assamese)'
      : labels?.bn ?? 'বাংলা (Bengali)';
    return {
      code: 'en',
      pillText: `${detectedPrefix}: ${label}`,
      shortLabel: label,
    };
  }

  if (DEVANAGARI_REGEX.test(trimmed)) {
    const isMarathi = uiLanguage === 'mr' && !t?.code?.startsWith('hi');
    const label = isMarathi
      ? labels?.mr ?? 'मराठी (Marathi)'
      : labels?.hi ?? 'हिंदी (Hindi)';
    return {
      code: isMarathi ? 'en' : 'hi',
      pillText: `${detectedPrefix}: ${label}`,
      shortLabel: label,
    };
  }

  if (HINGLISH_REGEX.test(trimmed)) {
    const label = labels?.hinglish ?? 'Hinglish';
    return {
      code: 'hinglish',
      pillText: `${detectedPrefix}: ${label}`,
      shortLabel: label,
    };
  }

  const enLabel = labels?.en ?? 'English';
  return {
    code: 'en',
    pillText: `${detectedPrefix}: ${enLabel}`,
    shortLabel: enLabel,
  };
}

export function getResponseLanguageLabel(
  code: DetectedLanguage,
  t?: TranslationDictionary
): string {
  if (t) {
    switch (code) {
      case 'hi':
        return t.languageLabels.hi;
      case 'hinglish':
        return t.languageLabels.hinglish;
      default:
        return t.languageLabels.en;
    }
  }
  switch (code) {
    case 'hi':
      return 'हिंदी (Hindi)';
    case 'hinglish':
      return 'Hinglish';
    default:
      return 'English';
  }
}
