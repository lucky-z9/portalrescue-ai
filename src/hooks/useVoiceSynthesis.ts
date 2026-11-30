import { useCallback, useEffect, useRef, useState } from 'react';
import { isSpeechSynthesisSupported } from '../utils/speechConfig';
import {
  createVoiceSynthesisController,
  type SpeechSynthesisControllerLike,
  type SpeechSynthesisUtteranceLike,
  type VoiceSynthesisSnapshot,
} from '../utils/speechSession';

export type { SpeechSynthesisControllerLike, SpeechSynthesisUtteranceLike };

export interface UseVoiceSynthesisOptions {
  synthesis?: SpeechSynthesisControllerLike | null;
  UtteranceCtor?: new (text: string) => SpeechSynthesisUtteranceLike;
}

export function useVoiceSynthesis(options?: UseVoiceSynthesisOptions) {
  const getSynth = useCallback((): SpeechSynthesisControllerLike | null => {
    if (options?.synthesis !== undefined) {
      return options.synthesis;
    }
    if (typeof window !== 'undefined' && isSpeechSynthesisSupported(window)) {
      return window.speechSynthesis as unknown as SpeechSynthesisControllerLike;
    }
    return null;
  }, [options?.synthesis]);

  const getUtteranceCtor = useCallback(() => {
    if (options?.UtteranceCtor !== undefined) {
      return options.UtteranceCtor;
    }
    if (typeof window !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function') {
      return window.SpeechSynthesisUtterance as unknown as new (
        text: string
      ) => SpeechSynthesisUtteranceLike;
    }
    return null;
  }, [options?.UtteranceCtor]);

  const [snapshot, setSnapshot] = useState<VoiceSynthesisSnapshot>(() => ({
    playbackState: 'idle',
    voices: getSynth()?.getVoices() ?? [],
    matchedVoice: null,
    errorCategory: null,
  }));

  const controllerRef = useRef<ReturnType<typeof createVoiceSynthesisController> | null>(
    null
  );

  if (!controllerRef.current) {
    controllerRef.current = createVoiceSynthesisController({
      getSynth,
      getUtteranceCtor,
      onChange: setSnapshot,
    });
  }

  useEffect(() => {
    const synth = getSynth();
    if (!synth) return;

    const handleVoicesChanged = () => {
      controllerRef.current?.refreshVoices();
    };

    handleVoicesChanged();
    synth.addEventListener?.('voiceschanged', handleVoicesChanged);
    return () => {
      synth.removeEventListener?.('voiceschanged', handleVoicesChanged);
      controllerRef.current?.stop();
    };
  }, [getSynth]);

  const isSupported = Boolean(getSynth() && getUtteranceCtor());

  return {
    isSupported,
    voices: snapshot.voices,
    matchedVoice: snapshot.matchedVoice,
    playbackState: snapshot.playbackState,
    errorCategory: snapshot.errorCategory,
    play: useCallback((text?: string, targetLocale?: string) => {
      controllerRef.current?.play(text, targetLocale);
    }, []),
    pause: useCallback(() => {
      controllerRef.current?.pause();
    }, []),
    resume: useCallback(() => {
      controllerRef.current?.resume();
    }, []),
    stop: useCallback(() => {
      controllerRef.current?.stop();
    }, []),
    replay: useCallback(() => {
      controllerRef.current?.replay();
    }, []),
  };
}
