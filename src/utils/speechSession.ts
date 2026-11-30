import type { UiLanguage } from '../i18n/types';
import {
  checkRecognitionCapabilities,
  getSpeechLocale,
  mapSpeechRecognitionErrorCode,
  selectMatchingSystemVoice,
  type SpeechRecognitionConstructorLike,
  type SpeechRecognitionErrorEventLike,
  type SpeechRecognitionEventLike,
  type SpeechRecognitionLike,
  type SystemVoiceLike,
  type VoiceErrorCategory,
  type VoiceInputState,
  type VoicePlaybackState,
} from './speechConfig';

export interface VoiceRecognitionSnapshot {
  voiceState: VoiceInputState;
  speechLocale: string;
  onDeviceAvailable: boolean;
  transcript: string;
  interimTranscript: string;
  errorCategory: VoiceErrorCategory | null;
}

export interface SpeechSynthesisUtteranceLike {
  text: string;
  lang: string;
  voice: SystemVoiceLike | null;
  onstart: (() => void) | null;
  onpause: (() => void) | null;
  onresume: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
}

export interface SpeechSynthesisControllerLike {
  getVoices: () => SystemVoiceLike[];
  speak: (utterance: SpeechSynthesisUtteranceLike) => void;
  cancel: () => void;
  pause: () => void;
  resume: () => void;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export interface VoiceSynthesisSnapshot {
  playbackState: VoicePlaybackState;
  voices: SystemVoiceLike[];
  matchedVoice: SystemVoiceLike | null;
  errorCategory: VoiceErrorCategory | null;
}

/**
 * Stateful Web Speech recognition session controller shared by React hook and Node tests.
 * Never persists transcripts or logs spoken user text.
 */
export function createVoiceRecognitionController(options: {
  language: UiLanguage;
  getCtor: () => SpeechRecognitionConstructorLike | null;
  onChange: (snapshot: VoiceRecognitionSnapshot) => void;
}) {
  let speechLocale = getSpeechLocale(options.language);
  let snapshot: VoiceRecognitionSnapshot = {
    voiceState: 'ready',
    speechLocale,
    onDeviceAvailable: false,
    transcript: '',
    interimTranscript: '',
    errorCategory: null,
  };

  let activeRecognition: SpeechRecognitionLike | null = null;
  let intentionalCancel = false;
  let errorOccurred = false;
  let finalTranscript = '';
  let interimTranscript = '';

  const emit = (patch: Partial<VoiceRecognitionSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    options.onChange(snapshot);
  };

  const abortActive = () => {
    if (activeRecognition) {
      intentionalCancel = true;
      try {
        activeRecognition.abort();
      } catch {
        // Ignore abort errors on inactive instances.
      }
      activeRecognition = null;
    }
  };

  return {
    getSnapshot: () => snapshot,

    setLanguage: async (nextLanguage: UiLanguage) => {
      abortActive();
      speechLocale = getSpeechLocale(nextLanguage);
      finalTranscript = '';
      interimTranscript = '';
      intentionalCancel = false;
      errorOccurred = false;
      emit({
        voiceState: 'ready',
        speechLocale,
        onDeviceAvailable: false,
        transcript: '',
        interimTranscript: '',
        errorCategory: null,
      });
      const caps = await checkRecognitionCapabilities(options.getCtor(), speechLocale);
      emit({ onDeviceAvailable: caps.onDeviceAvailable });
    },

    refreshCapabilities: async () => {
      const caps = await checkRecognitionCapabilities(options.getCtor(), speechLocale);
      emit({ onDeviceAvailable: caps.onDeviceAvailable });
      return caps;
    },

    startListening: async () => {
      abortActive();
      const ctor = options.getCtor();
      if (!ctor) {
        emit({ voiceState: 'error', errorCategory: 'not_supported' });
        return;
      }

      const caps = await checkRecognitionCapabilities(ctor, speechLocale);
      if (caps.languageSupported === 'unsupported') {
        emit({
          voiceState: 'error',
          errorCategory: 'language_not_supported',
          onDeviceAvailable: caps.onDeviceAvailable,
        });
        return;
      }

      intentionalCancel = false;
      errorOccurred = false;
      finalTranscript = '';
      interimTranscript = '';
      emit({
        onDeviceAvailable: caps.onDeviceAvailable,
        transcript: '',
        interimTranscript: '',
        errorCategory: null,
      });

      try {
        const recognition = new ctor();
        recognition.lang = speechLocale;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        if (caps.onDeviceAvailable && 'processLocally' in recognition) {
          recognition.processLocally = true;
        }

        recognition.onstart = () => {
          emit({ voiceState: 'listening' });
        };

        recognition.onspeechend = () => {
          if (!intentionalCancel && !errorOccurred) {
            emit({ voiceState: 'processing_speech' });
          }
        };

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
          let nextFinal = '';
          let nextInterim = '';
          for (let i = 0; i < event.results.length; i += 1) {
            const res = event.results[i];
            const piece = res?.[0]?.transcript ?? '';
            if (res?.isFinal) {
              nextFinal += (nextFinal ? ' ' : '') + piece.trim();
            } else if (piece.trim()) {
              nextInterim += (nextInterim ? ' ' : '') + piece.trim();
            }
          }
          if (nextFinal) {
            finalTranscript = nextFinal;
          }
          interimTranscript = nextInterim;
          emit({
            transcript: nextFinal || snapshot.transcript,
            interimTranscript: nextInterim,
          });
        };

        recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
          if (intentionalCancel && event.error === 'aborted') {
            return;
          }
          errorOccurred = true;
          activeRecognition = null;
          emit({
            voiceState: 'error',
            errorCategory: mapSpeechRecognitionErrorCode(event.error),
          });
        };

        recognition.onend = () => {
          activeRecognition = null;
          if (intentionalCancel) {
            intentionalCancel = false;
            emit({ voiceState: 'ready' });
            return;
          }
          if (errorOccurred) {
            return;
          }
          const combined = (finalTranscript || interimTranscript).trim();
          if (combined) {
            finalTranscript = combined;
            emit({
              transcript: combined,
              interimTranscript: '',
              voiceState: 'transcript_ready',
            });
          } else {
            emit({
              voiceState: 'error',
              errorCategory: 'no_speech',
            });
          }
        };

        activeRecognition = recognition;
        emit({ voiceState: 'listening' });
        recognition.start();
      } catch {
        activeRecognition = null;
        emit({ voiceState: 'error', errorCategory: 'permission_denied' });
      }
    },

    stopListening: () => {
      if (!activeRecognition) return;
      emit({ voiceState: 'processing_speech' });
      try {
        activeRecognition.stop();
      } catch {
        const combined = (finalTranscript || interimTranscript).trim();
        if (combined) {
          emit({ transcript: combined, voiceState: 'transcript_ready' });
        } else {
          emit({ voiceState: 'error', errorCategory: 'aborted' });
        }
      }
    },

    cancelListening: () => {
      abortActive();
      finalTranscript = '';
      interimTranscript = '';
      emit({
        voiceState: 'ready',
        transcript: '',
        interimTranscript: '',
        errorCategory: null,
      });
    },

    setTranscript: (nextText: string) => {
      finalTranscript = nextText;
      emit({
        transcript: nextText,
        errorCategory: nextText.trim() ? null : snapshot.errorCategory,
      });
    },

    markSubmitting: () => {
      emit({ voiceState: 'submitting' });
    },

    destroy: () => {
      abortActive();
    },
  };
}

/**
 * Stateful Web Speech synthesis controller shared by React hook and Node tests.
 * Refuses to speak when no matching system voice exists for the target language.
 */
export function createVoiceSynthesisController(options: {
  getSynth: () => SpeechSynthesisControllerLike | null;
  getUtteranceCtor: () => (new (text: string) => SpeechSynthesisUtteranceLike) | null;
  onChange: (snapshot: VoiceSynthesisSnapshot) => void;
}) {
  let snapshot: VoiceSynthesisSnapshot = {
    playbackState: 'idle',
    voices: options.getSynth()?.getVoices() ?? [],
    matchedVoice: null,
    errorCategory: null,
  };
  let lastPayload: { text: string; locale: string } | null = null;
  let activePlaybackId = 0;
  let pendingVoiceLoadRetry = false;

  const emit = (patch: Partial<VoiceSynthesisSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    options.onChange(snapshot);
  };

  const refreshVoices = () => {
    const synth = options.getSynth();
    if (!synth) {
      emit({ voices: [] });
      return [];
    }
    try {
      const next = synth.getVoices();
      emit({ voices: next });
      if (pendingVoiceLoadRetry && next.length > 0 && lastPayload) {
        pendingVoiceLoadRetry = false;
        play(lastPayload.text, lastPayload.locale);
      }
      return next;
    } catch {
      emit({ voices: [] });
      return [];
    }
  };

  const play = (text?: string, targetLocale?: string) => {
    const targetText = (text ?? lastPayload?.text ?? '').trim();
    const locale = targetLocale ?? lastPayload?.locale ?? 'en-IN';
    if (!targetText) return;

    lastPayload = { text: targetText, locale };

    const synth = options.getSynth();
    const UtteranceClass = options.getUtteranceCtor();
    if (!synth || !UtteranceClass) {
      pendingVoiceLoadRetry = false;
      emit({
        matchedVoice: null,
        errorCategory: 'synthesis_unsupported',
        playbackState: 'error',
      });
      return;
    }

    const latestVoices = synth.getVoices();
    const availableVoices = latestVoices;
    const voice = selectMatchingSystemVoice(availableVoices, locale);
    if (!voice) {
      pendingVoiceLoadRetry = latestVoices.length === 0;
      emit({
        voices: availableVoices,
        matchedVoice: null,
        errorCategory: 'voice_unavailable',
        playbackState: 'error',
      });
      return;
    }

    pendingVoiceLoadRetry = false;

    const token = ++activePlaybackId;
    try {
      synth.cancel();
    } catch {
      // Ignore cancel errors before speaking.
    }

    emit({
      voices: availableVoices,
      matchedVoice: voice,
      errorCategory: null,
    });

    try {
      const utterance = new UtteranceClass(targetText);
      utterance.voice = voice;
      utterance.lang = voice.lang || locale;

      utterance.onstart = () => {
        if (token !== activePlaybackId) return;
        emit({ playbackState: 'speaking' });
      };
      utterance.onpause = () => {
        if (token !== activePlaybackId) return;
        emit({ playbackState: 'paused' });
      };
      utterance.onresume = () => {
        if (token !== activePlaybackId) return;
        emit({ playbackState: 'speaking' });
      };
      utterance.onend = () => {
        if (token !== activePlaybackId) return;
        emit({ playbackState: 'completed' });
      };
      utterance.onerror = () => {
        if (token !== activePlaybackId) return;
        emit({
          errorCategory: 'playback_interrupted',
          playbackState: 'error',
        });
      };

      emit({ playbackState: 'speaking' });
      synth.speak(utterance);
    } catch {
      if (token !== activePlaybackId) return;
      emit({
        errorCategory: 'playback_interrupted',
        playbackState: 'error',
      });
    }
  };

  const pause = () => {
    const synth = options.getSynth();
    if (!synth || snapshot.playbackState !== 'speaking') return;
    try {
      synth.pause();
      emit({ playbackState: 'paused' });
    } catch {
      emit({ errorCategory: 'playback_interrupted', playbackState: 'error' });
    }
  };

  const resume = () => {
    const synth = options.getSynth();
    if (!synth || snapshot.playbackState !== 'paused') return;
    try {
      synth.resume();
      emit({ playbackState: 'speaking' });
    } catch {
      emit({ errorCategory: 'playback_interrupted', playbackState: 'error' });
    }
  };

  const stop = () => {
    pendingVoiceLoadRetry = false;
    activePlaybackId += 1;
    const synth = options.getSynth();
    if (synth) {
      try {
        synth.cancel();
      } catch {
        // Ignore cancel errors.
      }
    }
    emit({ playbackState: 'idle', errorCategory: null });
  };

  const replay = () => {
    if (lastPayload) {
      play(lastPayload.text, lastPayload.locale);
    }
  };

  return {
    getSnapshot: () => snapshot,
    refreshVoices,
    play,
    pause,
    resume,
    stop,
    replay,
  };
}
