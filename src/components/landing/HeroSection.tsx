import { useState, type FormEvent, type RefObject } from 'react';
import { useVoiceRecognition } from '../../hooks/useVoiceRecognition';
import { useTranslation } from '../../i18n/LanguageContext';
import type { DetectedLanguage, InputModality } from '../../types/portal';
import { detectInputLanguage } from '../../utils/language';
import { MaterialIcon } from '../MaterialIcon';
import { VoiceInputBar } from '../voice/VoiceInputBar';

interface HeroSectionProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmitQuery: (
    query: string,
    detectedLang: DetectedLanguage,
    modality: InputModality
  ) => Promise<void>;
  isSubmitting: boolean;
  apiError: string | null;
  onClearApiError: () => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
}

export function HeroSection({
  query,
  onQueryChange,
  onSubmitQuery,
  isSubmitting,
  apiError,
  onClearApiError,
  inputRef,
}: HeroSectionProps) {
  const [emptyError, setEmptyError] = useState(false);

  const { language, t, fontClass } = useTranslation();
  const copy = t.hero;
  const v = t.voice;
  const detection = detectInputLanguage(query, t, language);

  const {
    voiceState,
    speechLocale,
    onDeviceAvailable,
    transcript,
    interimTranscript,
    errorCategory,
    startListening,
    stopListening,
    cancelListening,
    setTranscript,
    markSubmitting,
    resetVoiceInput,
  } = useVoiceRecognition({ language });

  const showVoicePanel = voiceState !== 'ready';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setEmptyError(true);
      inputRef.current?.focus();
      return;
    }
    setEmptyError(false);
    resetVoiceInput();
    await onSubmitQuery(trimmed, detection.code, 'typed');
  };

  const handleSubmitVoiceTranscript = async () => {
    const trimmed = transcript.trim();
    if (!trimmed) return;
    setEmptyError(false);
    onClearApiError();
    markSubmitting();
    const voiceDetection = detectInputLanguage(trimmed, t, language);
    try {
      await onSubmitQuery(trimmed, voiceDetection.code, 'voice');
    } finally {
      resetVoiceInput();
    }
  };

  const handleChipClick = (chipQuery: string) => {
    setEmptyError(false);
    onClearApiError();
    cancelListening();
    onQueryChange(chipQuery);
    inputRef.current?.focus();
  };

  return (
    <section
      id="home"
      className={`bg-surface px-gutter-md py-8 md:px-0 md:pt-16 md:pb-20 border-b border-outline-subtle ${fontClass}`}
    >
      <div className="max-w-4xl mx-auto md:px-gutter-lg md:text-center">
        {/* Language support pill */}
        <div className="inline-flex items-center gap-gutter-xs md:gap-gutter-sm px-2.5 md:px-3 py-1 rounded-full bg-secondary text-on-secondary mb-gutter-md md:mb-gutter-lg">
          <MaterialIcon name="translate" className="text-[15px] md:text-[16px] text-primary" />
          <span className="md:hidden font-label text-label-sm">
            {copy.badgeMobile}
          </span>
          <span className="hidden md:inline font-label text-label-md">
            {copy.badgeDesktop}
          </span>
        </div>

        {/* Heading & Subcopy */}
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-surface text-balance mb-gutter-sm md:mb-gutter-md">
          {copy.heading}
        </h1>
        <p className="font-body text-body-md md:text-body-lg text-on-surface-variant text-pretty max-w-2xl md:mx-auto mb-gutter-lg md:mb-gutter-xl">
          {copy.subcopy}
        </p>

        {/* Single Clear Primary Problem-Input Box */}
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-outline rounded-lg md:rounded-xl p-gutter-md shadow-sm text-left mb-gutter-md md:mb-gutter-lg"
        >
          <div className="flex flex-col gap-gutter-sm md:gap-gutter-md">
            <label
              htmlFor="hero-problem-input"
              className="font-label text-label-sm text-on-surface-variant flex items-center gap-1.5"
            >
              <MaterialIcon name="edit_note" className="text-[17px] text-primary" />
              <span>{copy.inputLabel}</span>
            </label>

            <div className="flex items-start gap-gutter-sm">
              <MaterialIcon
                name="search"
                className="hidden md:inline-block text-[22px] text-primary mt-2 ml-1"
              />
              <textarea
                id="hero-problem-input"
                ref={inputRef}
                rows={3}
                value={query}
                disabled={isSubmitting}
                onChange={(e) => {
                  onQueryChange(e.target.value);
                  if (emptyError && e.target.value.trim()) {
                    setEmptyError(false);
                  }
                  if (apiError) {
                    onClearApiError();
                  }
                }}
                placeholder={copy.placeholder}
                aria-label={copy.inputLabel}
                className="w-full border-0 bg-transparent p-0 md:p-1 text-body-md md:text-body-lg text-on-surface placeholder:text-on-surface-variant focus:ring-0 resize-none md:min-h-[64px] disabled:opacity-60"
              />
            </div>

            {emptyError && (
              <div
                role="alert"
                className="px-3 py-2 rounded bg-warning-container text-on-warning-container font-body text-body-sm flex items-center gap-gutter-xs"
              >
                <MaterialIcon name="info" className="text-[16px] shrink-0" />
                <span>{copy.emptyWarning}</span>
              </div>
            )}

            {apiError && (
              <div
                role="alert"
                className="px-3 py-2.5 rounded bg-error-container text-on-error-container font-body text-body-sm flex flex-wrap items-center justify-between gap-gutter-sm"
              >
                <span className="flex items-center gap-gutter-xs">
                  <MaterialIcon name="cloud_off" className="text-[16px] shrink-0" />
                  <span>{apiError}</span>
                </span>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3 py-1 rounded bg-surface border border-outline text-on-surface hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change"
                >
                  {t.common.retry}
                </button>
              </div>
            )}

            {showVoicePanel && (
              <VoiceInputBar
                voiceState={voiceState}
                speechLocale={speechLocale}
                onDeviceAvailable={onDeviceAvailable}
                transcript={transcript}
                interimTranscript={interimTranscript}
                errorCategory={errorCategory}
                isSubmitting={isSubmitting}
                onStartListening={() => void startListening()}
                onStopListening={stopListening}
                onCancelListening={cancelListening}
                onTranscriptChange={setTranscript}
                onSubmitVoice={() => void handleSubmitVoiceTranscript()}
                onFallbackToTyped={() => {
                  cancelListening();
                  inputRef.current?.focus();
                }}
              />
            )}

            {/* Desktop Controls Bar */}
            <div className="hidden md:flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-sm border-t border-outline-subtle">
              <div className="flex flex-wrap items-center gap-gutter-md">
                <span className="inline-flex items-center gap-gutter-xs px-2.5 py-1 rounded bg-surface-subtle border border-outline-subtle text-on-surface-variant">
                  <MaterialIcon name="language" className="text-[15px] text-primary" />
                  <span className="font-label text-label-md">{detection.pillText}</span>
                </span>
                <span className="inline-flex items-center gap-gutter-xs text-on-surface-variant">
                  <MaterialIcon name="shield_lock" className="text-[16px] text-warning" />
                  <span className="font-body text-body-sm">{copy.safetyNote}</span>
                </span>
              </div>

              <div className="flex items-center gap-gutter-sm ml-auto">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    voiceState === 'listening'
                      ? stopListening()
                      : void startListening()
                  }
                  aria-label={v.micStartAria}
                  aria-pressed={voiceState === 'listening'}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded border transition-colors duration-state-change min-h-[42px] disabled:opacity-60 ${
                    voiceState === 'listening'
                      ? 'border-primary bg-primary-container text-on-primary-container'
                      : 'border-outline-subtle bg-surface-subtle text-on-surface hover:bg-surface'
                  }`}
                >
                  <MaterialIcon
                    name={voiceState === 'listening' ? 'stop' : 'mic'}
                    className="text-[18px] text-primary"
                  />
                  <span className="font-label text-label-md">
                    {voiceState === 'listening' ? v.micStopBtn : v.micStartBtn}
                  </span>
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 transition-colors duration-state-change min-h-[42px]"
                >
                  <span className="font-label text-label-lg">
                    {isSubmitting ? copy.submittingBtn : copy.submitBtn}
                  </span>
                  <MaterialIcon
                    name={isSubmitting ? 'hourglass_top' : 'arrow_forward'}
                    className="text-[18px]"
                  />
                </button>
              </div>
            </div>

            {/* Mobile Controls Bar */}
            <div className="md:hidden flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-subtle">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    voiceState === 'listening'
                      ? stopListening()
                      : void startListening()
                  }
                  aria-label={v.micStartAria}
                  aria-pressed={voiceState === 'listening'}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 rounded border min-h-[44px] disabled:opacity-60 ${
                    voiceState === 'listening'
                      ? 'border-primary bg-primary-container text-on-primary-container'
                      : 'border-outline-subtle bg-surface-subtle text-on-surface'
                  }`}
                >
                  <MaterialIcon
                    name={voiceState === 'listening' ? 'stop' : 'mic'}
                    className="text-[18px] text-primary"
                  />
                  <span className="font-label text-label-md">
                    {voiceState === 'listening' ? v.micStopBtn : v.micStartBtn}
                  </span>
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-label-lg min-h-[44px] transition-colors duration-state-change"
                >
                  <span>{isSubmitting ? copy.submittingBtn : copy.submitBtn}</span>
                  <MaterialIcon
                    name={isSubmitting ? 'hourglass_top' : 'arrow_forward'}
                    className="text-[18px]"
                  />
                </button>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant flex items-center gap-1">
                <MaterialIcon
                  name="shield_lock"
                  className="text-[15px] text-warning shrink-0"
                />
                <span>{copy.safetyNote}</span>
              </p>
            </div>

            {/* Pre-recording voice privacy & mode disclosure */}
            {!showVoicePanel && (
              <p className="font-body text-body-sm text-on-surface-variant">
                {v.privacyDisclosure}
              </p>
            )}
          </div>
        </form>

        {/* Example Query Suggestions */}
        <div className="flex flex-wrap items-center md:justify-center gap-gutter-xs md:gap-gutter-sm">
          <span className="hidden md:inline font-label text-label-md text-on-surface-variant mr-1">
            {copy.tryAsking}
          </span>
          {copy.chips.map((chip, idx) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => handleChipClick(chip.query)}
              className={`px-3 py-1.5 rounded-full bg-surface-subtle border border-outline-subtle hover:border-primary text-on-surface font-body text-body-sm transition-colors duration-state-change min-h-[36px] ${
                idx === 3 ? 'hidden md:inline-flex items-center' : 'inline-flex items-center'
              }`}
            >
              <span className="md:hidden">{chip.mobileLabel}</span>
              <span className="hidden md:inline">{chip.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
