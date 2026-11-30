import { useCallback, useEffect, useRef, useState } from 'react';
import type { UiLanguage } from '../i18n/types';
import {
  getSpeechLocale,
  getSpeechRecognitionConstructor,
  type SpeechRecognitionConstructorLike,
} from '../utils/speechConfig';
import {
  createVoiceRecognitionController,
  type VoiceRecognitionSnapshot,
} from '../utils/speechSession';

export interface UseVoiceRecognitionOptions {
  language: UiLanguage;
  recognitionCtor?: SpeechRecognitionConstructorLike | null;
}

export function useVoiceRecognition({
  language,
  recognitionCtor,
}: UseVoiceRecognitionOptions) {
  const getCtor = useCallback(
    () =>
      recognitionCtor !== undefined
        ? recognitionCtor
        : getSpeechRecognitionConstructor(),
    [recognitionCtor]
  );

  const [snapshot, setSnapshot] = useState<VoiceRecognitionSnapshot>(() => ({
    voiceState: 'ready',
    speechLocale: getSpeechLocale(language),
    onDeviceAvailable: false,
    transcript: '',
    interimTranscript: '',
    errorCategory: null,
  }));

  const controllerRef = useRef<ReturnType<typeof createVoiceRecognitionController> | null>(
    null
  );

  if (!controllerRef.current) {
    controllerRef.current = createVoiceRecognitionController({
      language,
      getCtor,
      onChange: setSnapshot,
    });
  }

  useEffect(() => {
    void controllerRef.current?.setLanguage(language);
  }, [language]);

  useEffect(() => {
    return () => {
      controllerRef.current?.destroy();
    };
  }, []);

  const isSupported = Boolean(getCtor());

  return {
    voiceState: snapshot.voiceState,
    isSupported,
    speechLocale: snapshot.speechLocale,
    onDeviceAvailable: snapshot.onDeviceAvailable,
    transcript: snapshot.transcript,
    interimTranscript: snapshot.interimTranscript,
    errorCategory: snapshot.errorCategory,
    startListening: useCallback(() => {
      return controllerRef.current?.startListening() ?? Promise.resolve();
    }, []),
    stopListening: useCallback(() => {
      controllerRef.current?.stopListening();
    }, []),
    cancelListening: useCallback(() => {
      controllerRef.current?.cancelListening();
    }, []),
    setTranscript: useCallback((nextText: string) => {
      controllerRef.current?.setTranscript(nextText);
    }, []),
    markSubmitting: useCallback(() => {
      controllerRef.current?.markSubmitting();
    }, []),
    resetVoiceInput: useCallback(() => {
      controllerRef.current?.cancelListening();
    }, []),
  };
}
