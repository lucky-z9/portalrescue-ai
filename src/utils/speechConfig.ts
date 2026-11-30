import type { UiLanguage } from '../i18n/types';

export const VOICE_LANGUAGE_MAP: Record<UiLanguage, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN',
  as: 'as-IN',
  bn: 'bn-IN',
  mr: 'mr-IN',
};

export type VoiceInputState =
  | 'ready'
  | 'listening'
  | 'processing_speech'
  | 'transcript_ready'
  | 'submitting'
  | 'error';

export type VoicePlaybackState =
  | 'idle'
  | 'speaking'
  | 'paused'
  | 'completed'
  | 'error';

export type VoiceErrorCategory =
  | 'not_supported'
  | 'permission_denied'
  | 'language_not_supported'
  | 'no_speech'
  | 'network'
  | 'audio_capture'
  | 'aborted'
  | 'synthesis_unsupported'
  | 'voice_unavailable'
  | 'playback_interrupted'
  | 'unknown';

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  onstart: ((ev: Event) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((ev: Event) => void) | null;
  onspeechend?: ((ev: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface SpeechRecognitionResultAlternativeLike {
  transcript: string;
  confidence?: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionResultAlternativeLike;
}

export interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

export interface SpeechRecognitionConstructorLike {
  new (): SpeechRecognitionLike;
  available?: (options: {
    langs: string[];
    processLocally?: boolean;
  }) => Promise<string> | string;
}

export interface RecognitionCapabilityCheck {
  supported: boolean;
  languageSupported: 'supported' | 'unsupported' | 'unknown';
  onDeviceAvailable: boolean;
}

export interface SystemVoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

export function getSpeechLocale(language: UiLanguage): string {
  return VOICE_LANGUAGE_MAP[language] ?? 'en-IN';
}

export function getSpeechRecognitionConstructor(
  globalObj: unknown = typeof window !== 'undefined' ? window : undefined
): SpeechRecognitionConstructorLike | null {
  if (!globalObj || typeof globalObj !== 'object') {
    return null;
  }
  const win = globalObj as Record<string, unknown>;
  const ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  return typeof ctor === 'function'
    ? (ctor as SpeechRecognitionConstructorLike)
    : null;
}

export function isSpeechSynthesisSupported(
  globalObj: unknown = typeof window !== 'undefined' ? window : undefined
): boolean {
  if (!globalObj || typeof globalObj !== 'object') {
    return false;
  }
  const win = globalObj as Record<string, unknown>;
  const synth = win.speechSynthesis as { speak?: unknown; getVoices?: unknown } | undefined;
  return Boolean(
    synth &&
      typeof synth.speak === 'function' &&
      typeof synth.getVoices === 'function' &&
      typeof win.SpeechSynthesisUtterance === 'function'
  );
}

export async function checkRecognitionCapabilities(
  ctor: SpeechRecognitionConstructorLike | null,
  locale: string
): Promise<RecognitionCapabilityCheck> {
  if (!ctor) {
    return {
      supported: false,
      languageSupported: 'unsupported',
      onDeviceAvailable: false,
    };
  }

  if (typeof ctor.available !== 'function') {
    return {
      supported: true,
      languageSupported: 'unknown',
      onDeviceAvailable: false,
    };
  }

  let onDeviceAvailable = false;
  let languageSupported: 'supported' | 'unsupported' | 'unknown' = 'unknown';

  try {
    const localStatus = String(
      await ctor.available({ langs: [locale], processLocally: true })
    ).toLowerCase();
    if (localStatus === 'available') {
      onDeviceAvailable = true;
      languageSupported = 'supported';
    }
  } catch {
    onDeviceAvailable = false;
  }

  if (languageSupported !== 'supported') {
    try {
      const remoteStatus = String(
        await ctor.available({ langs: [locale], processLocally: false })
      ).toLowerCase();
      if (remoteStatus === 'available' || remoteStatus === 'downloadable' || remoteStatus === 'downloading') {
        languageSupported = 'supported';
      } else if (remoteStatus === 'unavailable') {
        languageSupported = 'unsupported';
      }
    } catch {
      languageSupported = 'unknown';
    }
  }

  return {
    supported: true,
    languageSupported,
    onDeviceAvailable,
  };
}

/**
 * Match a system voice strictly to the target BCP-47 language tag (e.g. hi-IN -> hi-IN or hi).
 * Never falls back to an unrelated language (e.g. will never pick en-US for hi-IN).
 */
export function selectMatchingSystemVoice<T extends SystemVoiceLike>(
  voices: readonly T[],
  targetLocale: string
): T | null {
  if (!voices.length || !targetLocale.trim()) {
    return null;
  }

  const normalizedTarget = targetLocale.trim().toLowerCase().replace(/_/g, '-');
  const targetPrimary = normalizedTarget.split('-')[0];

  const exactMatches = voices.filter(
    (v) => v.lang.trim().toLowerCase().replace(/_/g, '-') === normalizedTarget
  );
  if (exactMatches.length > 0) {
    return exactMatches.find((v) => v.localService) ?? exactMatches[0];
  }

  const primaryMatches = voices.filter((v) => {
    const primary = v.lang.trim().toLowerCase().replace(/_/g, '-').split('-')[0];
    return primary === targetPrimary;
  });
  if (primaryMatches.length > 0) {
    return primaryMatches.find((v) => v.localService) ?? primaryMatches[0];
  }

  return null;
}

export function mapSpeechRecognitionErrorCode(code: string): VoiceErrorCategory {
  const normalized = (code || '').trim().toLowerCase();
  if (normalized === 'not-allowed' || normalized === 'service-not-allowed') {
    return 'permission_denied';
  }
  if (normalized === 'language-not-supported') {
    return 'language_not_supported';
  }
  if (normalized === 'no-speech') {
    return 'no_speech';
  }
  if (normalized === 'network') {
    return 'network';
  }
  if (normalized === 'audio-capture') {
    return 'audio_capture';
  }
  if (normalized === 'aborted') {
    return 'aborted';
  }
  return 'unknown';
}
