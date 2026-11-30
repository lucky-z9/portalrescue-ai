import { useTranslation } from '../../i18n/LanguageContext';
import type { VoiceErrorCategory, VoiceInputState } from '../../utils/speechConfig';
import { MaterialIcon } from '../MaterialIcon';

interface VoiceInputBarProps {
  voiceState: VoiceInputState;
  speechLocale: string;
  onDeviceAvailable: boolean;
  transcript: string;
  interimTranscript: string;
  errorCategory: VoiceErrorCategory | null;
  isSubmitting: boolean;
  onStartListening: () => void;
  onStopListening: () => void;
  onCancelListening: () => void;
  onTranscriptChange: (value: string) => void;
  onSubmitVoice: () => void;
  onFallbackToTyped: () => void;
}

export function VoiceInputBar({
  voiceState,
  speechLocale,
  onDeviceAvailable,
  transcript,
  interimTranscript,
  errorCategory,
  isSubmitting,
  onStartListening,
  onStopListening,
  onCancelListening,
  onTranscriptChange,
  onSubmitVoice,
  onFallbackToTyped,
}: VoiceInputBarProps) {
  const { t, fontClass } = useTranslation();
  const v = t.voice;

  const isListening = voiceState === 'listening';
  const isProcessingSpeech = voiceState === 'processing_speech';
  const isTranscriptReady = voiceState === 'transcript_ready';
  const isError = voiceState === 'error';

  const statusLabel = v.states[voiceState] ?? v.states.ready;
  const errorText = errorCategory ? v.errors[errorCategory] ?? v.errors.unknown : null;

  return (
    <div
      className={`rounded-lg border border-outline-subtle bg-surface-subtle p-gutter-sm md:p-gutter-md flex flex-col gap-gutter-sm ${fontClass}`}
    >
      {/* Pre-recording Privacy Disclosure & Local vs Remote Mode Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-xs text-body-sm">
        <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
          <MaterialIcon
            name={onDeviceAvailable ? 'verified_user' : 'language'}
            className="text-[15px] text-primary shrink-0"
          />
          <span>{onDeviceAvailable ? v.modeLocalBadge : v.modeRemoteBadge}</span>
          <span className="font-mono text-mono-sm">({speechLocale})</span>
        </span>
        <span className="px-2 py-0.5 rounded bg-surface border border-outline-subtle font-label text-label-sm text-on-surface">
          {statusLabel}
        </span>
      </div>

      <p className="font-body text-body-sm text-on-surface-variant">
        {v.privacyDisclosure}
      </p>

      {/* Active Listening State */}
      {(isListening || isProcessingSpeech) && (
        <div
          role="status"
          aria-live="polite"
          className="p-gutter-sm rounded bg-secondary border border-primary/40 flex flex-col gap-gutter-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="inline-flex items-center gap-2 font-label text-label-md text-on-secondary">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-error animate-pulse shrink-0"
              />
              <span>
                {isProcessingSpeech ? v.states.processing_speech : v.listeningBanner}
              </span>
            </span>

            <div className="flex items-center gap-gutter-xs">
              {isListening && (
                <button
                  type="button"
                  onClick={onStopListening}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-md min-h-[38px]"
                >
                  <MaterialIcon name="stop" className="text-[16px]" />
                  <span>{v.micStopBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onCancelListening}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-outline bg-surface text-on-surface hover:bg-surface-subtle font-label text-label-md min-h-[38px]"
              >
                <MaterialIcon name="close" className="text-[16px]" />
                <span>{v.micCancelBtn}</span>
              </button>
            </div>
          </div>

          {(interimTranscript || transcript) && (
            <p className="font-body text-body-sm text-on-surface bg-surface rounded px-2.5 py-1.5 border border-outline-subtle">
              {transcript || interimTranscript}
            </p>
          )}
        </div>
      )}

      {/* Editable Transcript Review Before Submission */}
      {isTranscriptReady && (
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="voice-transcript-editor"
            className="font-label text-label-sm text-on-surface"
          >
            {v.transcriptLabel}
          </label>
          <textarea
            id="voice-transcript-editor"
            rows={2}
            value={transcript}
            disabled={isSubmitting}
            onChange={(e) => onTranscriptChange(e.target.value)}
            placeholder={v.transcriptPlaceholder}
            className="w-full rounded border border-outline bg-surface px-3 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-gutter-xs pt-1">
            <button
              type="button"
              disabled={isSubmitting || !transcript.trim()}
              onClick={onSubmitVoice}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-label-lg min-h-[42px]"
            >
              <MaterialIcon name="send" className="text-[17px]" />
              <span>{isSubmitting ? v.states.submitting : v.submitVoiceBtn}</span>
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onStartListening}
              className="inline-flex items-center gap-1 px-3 py-2 rounded border border-outline bg-surface text-on-surface hover:bg-surface-subtle font-label text-label-md min-h-[42px]"
            >
              <MaterialIcon name="mic" className="text-[17px] text-primary" />
              <span>{v.micRetryBtn}</span>
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onCancelListening}
              className="inline-flex items-center gap-1 px-3 py-2 rounded text-on-surface-variant hover:text-on-surface font-label text-label-md min-h-[42px]"
            >
              <span>{v.micCancelBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* Voice Error Notice with Typed Fallback */}
      {isError && errorText && (
        <div
          role="alert"
          className="p-gutter-sm rounded bg-error-container text-on-error-container flex flex-col gap-gutter-xs"
        >
          <div className="flex items-start gap-gutter-xs">
            <MaterialIcon name="mic_off" className="text-[18px] mt-0.5 shrink-0" />
            <p className="font-body text-body-sm">{errorText}</p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-xs">
            {errorCategory !== 'not_supported' &&
              errorCategory !== 'language_not_supported' && (
                <button
                  type="button"
                  onClick={onStartListening}
                  className="px-3 py-1.5 rounded bg-surface border border-outline text-on-surface hover:bg-surface-subtle font-label text-label-md min-h-[38px]"
                >
                  {v.micRetryBtn}
                </button>
              )}
            <button
              type="button"
              onClick={onFallbackToTyped}
              className="px-3 py-1.5 rounded bg-surface border border-outline text-on-surface hover:bg-surface-subtle font-label text-label-md min-h-[38px]"
            >
              {v.useTypedBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
