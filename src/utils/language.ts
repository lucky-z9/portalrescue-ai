import type { DetectedLanguage } from '../types/portal';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const HINGLISH_REGEX = /\b(kya|aa raha|karun|hai|nahi|kaise|mein|kahan|kyun|mera|apna)\b/i;

export interface LanguageDetectionResult {
  code: DetectedLanguage;
  pillText: string;
  shortLabel: string;
}

export function detectInputLanguage(value: string): LanguageDetectionResult {
  const trimmed = value.trim();
  if (!trimmed) {
    return {
      code: 'en',
      pillText: 'Auto-detect: English / Hinglish / हिंदी',
      shortLabel: 'English / Hinglish / हिंदी',
    };
  }

  if (DEVANAGARI_REGEX.test(trimmed)) {
    return {
      code: 'hi',
      pillText: 'Detected language: हिंदी (Hindi)',
      shortLabel: 'हिंदी (Hindi)',
    };
  }

  if (HINGLISH_REGEX.test(trimmed)) {
    return {
      code: 'hinglish',
      pillText: 'Detected language: Hinglish',
      shortLabel: 'Hinglish',
    };
  }

  return {
    code: 'en',
    pillText: 'Detected language: English',
    shortLabel: 'English',
  };
}

export function getResponseLanguageLabel(code: DetectedLanguage): string {
  switch (code) {
    case 'hi':
      return 'हिंदी (Hindi)';
    case 'hinglish':
      return 'Hinglish';
    default:
      return 'English';
  }
}
