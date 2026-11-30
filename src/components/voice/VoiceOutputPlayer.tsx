import { useEffect, useState } from 'react';
import { useTranslation } from '../../i18n/LanguageContext';
import type { InputModality } from '../../types/portal';
import type {
  SystemVoiceLike,
  VoiceErrorCategory,
  VoicePlaybackState,
} from '../../utils/speechConfig';
import { MaterialIcon } from '../MaterialIcon';

interface VoiceOutputPlayerProps {
  inputModality?: InputModality;
  playbackState: VoicePlaybackState;
  matchedVoice: SystemVoiceLike | null;
  errorCategory: VoiceErrorCategory | null;
  spokenText: string;
  speechLocale: string;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onReplay: () => void;
}

export function VoiceOutputPlayer({
  inputModality = 'voice',
  playbackState,
  matchedVoice,
  errorCategory,
  spokenText,
  speechLocale,
  onPlay,
  onPause,
  onResume,
  onStop,
  onReplay,
}: VoiceOutputPlayerProps) {
  const { t, fontClass } = useTranslation();
  const [showTranscript, setShowTranscript] = useState(false);
  const [typedExpanded, setTypedExpanded] = useState(inputModality === 'voice');

  useEffect(() => {
    setTypedExpanded(inputModality === 'voice');
    setShowTranscript(false);
  }, [inputModality, spokenText]);

  const v = t.voice;
  const vo = v.output;
  const stateLabel = v.states[playbackState] ?? v.states.idle;
  const errorText = errorCategory ? v.errors[errorCategory] ?? v.errors.unknown : null;
  const voiceUnavailable =
    errorCategory === 'voice_unavailable' || errorCategory === 'synthesis_unsupported';

  const isSpeaking = playbackState === 'speaking';
  const isPaused = playbackState === 'paused';
  const canPlay = !isSpeaking && !isPaused;
  const canPause = isSpeaking;
  const canResume = isPaused;
  const canStop = isSpeaking || isPaused;
  const canReplay = Boolean(spokenText.trim());

  const showCompactListenBar =
    inputModality === 'typed' && !typedExpanded && playbackState === 'idle';

  if (showCompactListenBar) {
    return (
      <section
        aria-label={vo.heading}
        className={`rounded-lg border border-outline-subtle bg-surface-subtle px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm ${fontClass}`}
      >
        <div className="flex items-center gap-gutter-xs text-on-surface-variant">
          <MaterialIcon name="volume_up" className="text-[19px] text-primary shrink-0" />
          <p className="font-body text-body-sm">{vo.modeTypedNotice}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setTypedExpanded(true);
            onPlay();
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-md min-h-[40px] shrink-0 transition-colors duration-state-change"
        >
          <MaterialIcon name="volume_up" className="text-[18px]" />
          <span>{vo.listenBtn}</span>
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label={vo.heading}
      className={`rounded-lg border border-outline bg-secondary/60 p-gutter-md flex flex-col gap-gutter-sm ${fontClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-xs">
          <MaterialIcon name="volume_up" className="text-[20px] text-primary shrink-0" />
          <h3 className="font-title text-title-md text-on-surface">{vo.heading}</h3>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface border border-outline-subtle font-label text-label-sm text-on-surface">
          {stateLabel}
        </span>
      </div>

      <p className="font-body text-body-sm text-on-surface-variant">
        {inputModality === 'voice' ? vo.modeVoiceNotice : vo.modeTypedNotice}
      </p>

      {matchedVoice && (
        <p className="font-mono text-mono-sm text-on-surface-variant">
          {vo.matchedVoiceLabel}: {matchedVoice.name} ({matchedVoice.lang})
        </p>
      )}

      {playbackState === 'error' && errorText && (
        <div
          role="alert"
          className="p-gutter-sm rounded bg-warning-container text-on-warning-container flex items-start gap-gutter-xs"
        >
          <MaterialIcon name="volume_off" className="text-[18px] mt-0.5 shrink-0" />
          <p className="font-body text-body-sm">{errorText}</p>
        </div>
      )}

      {/* Playback Controls: Play, Pause, Resume, Stop, Replay */}
      <div className="flex flex-wrap items-center gap-gutter-xs">
        {!voiceUnavailable && (
          <>
            <button
              type="button"
              disabled={!canPlay}
              onClick={onPlay}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-45 disabled:pointer-events-none font-label text-label-md min-h-[40px]"
            >
              <MaterialIcon name="play_arrow" className="text-[18px]" />
              <span>{vo.playBtn}</span>
            </button>

            <button
              type="button"
              disabled={!canPause}
              onClick={onPause}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline bg-surface text-on-surface hover:bg-surface-subtle disabled:opacity-45 disabled:pointer-events-none font-label text-label-md min-h-[40px]"
            >
              <MaterialIcon name="pause" className="text-[18px]" />
              <span>{vo.pauseBtn}</span>
            </button>

            <button
              type="button"
              disabled={!canResume}
              onClick={onResume}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline bg-surface text-on-surface hover:bg-surface-subtle disabled:opacity-45 disabled:pointer-events-none font-label text-label-md min-h-[40px]"
            >
              <MaterialIcon name="play_arrow" className="text-[18px]" />
              <span>{vo.resumeBtn}</span>
            </button>

            <button
              type="button"
              disabled={!canStop}
              onClick={onStop}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline bg-surface text-on-surface hover:bg-surface-subtle disabled:opacity-45 disabled:pointer-events-none font-label text-label-md min-h-[40px]"
            >
              <MaterialIcon name="stop" className="text-[18px]" />
              <span>{vo.stopBtn}</span>
            </button>

            <button
              type="button"
              disabled={!canReplay}
              onClick={onReplay}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline bg-surface text-on-surface hover:bg-surface-subtle disabled:opacity-45 disabled:pointer-events-none font-label text-label-md min-h-[40px]"
            >
              <MaterialIcon name="replay" className="text-[18px]" />
              <span>{vo.replayBtn}</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setShowTranscript((prev) => !prev)}
          aria-expanded={showTranscript}
          className="inline-flex items-center gap-1 px-3 py-2 rounded text-primary hover:bg-primary-container font-label text-label-md min-h-[40px] ml-auto"
        >
          <MaterialIcon
            name={showTranscript ? 'visibility_off' : 'subtitles'}
            className="text-[17px]"
          />
          <span>{showTranscript ? vo.hideTranscriptBtn : vo.showTranscriptBtn}</span>
        </button>
      </div>

      {showTranscript && (
        <div className="p-gutter-sm rounded bg-surface border border-outline-subtle">
          <p className="font-label text-label-sm text-on-surface-variant mb-1">
            {vo.spokenTextLabel} ({speechLocale})
          </p>
          <p className="font-body text-body-sm text-on-surface whitespace-pre-line">
            {spokenText}
          </p>
        </div>
      )}
    </section>
  );
}
