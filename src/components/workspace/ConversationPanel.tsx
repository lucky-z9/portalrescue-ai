import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import { useVoiceRecognition } from '../../hooks/useVoiceRecognition';
import { useTranslation } from '../../i18n/LanguageContext';
import type { ChatMessage, DetectedLanguage, InputModality } from '../../types/portal';
import { getResponseLanguageLabel } from '../../utils/language';
import { MaterialIcon } from '../MaterialIcon';
import { VoiceInputBar } from '../voice/VoiceInputBar';

interface ConversationPanelProps {
  messages: ChatMessage[];
  detectedLanguage: DetectedLanguage;
  responseLanguage: DetectedLanguage;
  onResponseLanguageChange: (lang: DetectedLanguage) => void;
  onSendMessage: (text: string, modality: InputModality) => void;
  isSending: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  populatedQuestion?: string;
}

export function ConversationPanel({
  messages,
  detectedLanguage,
  responseLanguage,
  onResponseLanguageChange,
  onSendMessage,
  isSending,
  inputRef,
  populatedQuestion,
}: ConversationPanelProps) {
  const { language, t, fontClass } = useTranslation();
  const cp = t.workspace.conversation;
  const v = t.voice;

  const [draft, setDraft] = useState('');
  const [emptyDraftNotice, setEmptyDraftNotice] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (populatedQuestion !== undefined) {
      setDraft(populatedQuestion);
      if (populatedQuestion) {
        setEmptyDraftNotice(false);
      }
    }
  }, [populatedQuestion]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, isSending]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) {
      setEmptyDraftNotice(true);
      inputRef.current?.focus();
      return;
    }
    setEmptyDraftNotice(false);
    resetVoiceInput();
    onSendMessage(trimmed, 'typed');
    setDraft('');
  };

  const handleSubmitVoice = () => {
    const trimmed = transcript.trim();
    if (!trimmed) return;
    setEmptyDraftNotice(false);
    markSubmitting();
    onSendMessage(trimmed, 'voice');
    resetVoiceInput();
  };

  return (
    <section
      aria-label={cp.heading}
      className={`bg-surface border border-outline-subtle rounded-lg flex flex-col justify-between md:min-h-[680px] ${fontClass}`}
    >
      {/* Panel Header */}
      <div className="p-gutter-md md:p-gutter-lg border-b border-outline-subtle flex items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-title text-title-md md:text-title-lg text-on-surface">
            {cp.heading}
          </h1>
          <span className="font-body text-body-sm text-on-surface-variant">
            {cp.detectedLanguageLabel}: {getResponseLanguageLabel(detectedLanguage, t)}
          </span>
        </div>
        <select
          aria-label={cp.responseLanguageLabel}
          value={responseLanguage}
          onChange={(e) =>
            onResponseLanguageChange(e.target.value as DetectedLanguage)
          }
          className="rounded border border-outline-subtle bg-surface-subtle px-2.5 py-1.5 font-label text-label-md text-on-surface focus:border-primary focus:ring-0"
        >
          <option value="hinglish">{cp.responseLangOptions.hinglish}</option>
          <option value="en">{cp.responseLangOptions.en}</option>
          <option value="hi">{cp.responseLangOptions.hi}</option>
        </select>
      </div>

      {/* Conversation History */}
      <div className="flex-1 p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-sm md:gap-gutter-md overflow-y-auto max-h-[460px]">
        {messages.length === 0 ? (
          <div className="my-auto py-8 text-center">
            <MaterialIcon
              name="chat_bubble_outline"
              className="text-[28px] text-on-surface-variant mb-gutter-xs"
            />
            <p className="font-title text-title-md text-on-surface mb-1">
              {cp.emptyHeading}
            </p>
            <p className="font-body text-body-sm text-on-surface-variant">
              {cp.emptySubcopy}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={
                  isUser
                    ? 'bg-secondary text-on-secondary rounded-lg p-gutter-sm md:p-gutter-md'
                    : 'bg-surface-subtle border border-outline-subtle rounded-lg p-gutter-sm md:p-gutter-md'
                }
              >
                <div className="flex items-center justify-between gap-gutter-sm mb-1">
                  <span
                    className={`font-label text-label-sm uppercase ${
                      isUser ? 'text-on-primary-container' : 'text-on-surface-variant'
                    }`}
                  >
                    {msg.label}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    {msg.timestamp}
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface">{msg.text}</p>
              </div>
            );
          })
        )}

        {isSending && (
          <div className="bg-surface-subtle border border-outline-subtle rounded-lg p-gutter-sm md:p-gutter-md flex items-center gap-gutter-sm text-on-surface-variant">
            <MaterialIcon name="hourglass_top" className="text-[18px] text-primary" />
            <span className="font-body text-body-sm">{cp.processingMessage}</span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Follow-up Input & Voice Panel */}
      <form
        onSubmit={handleSubmit}
        className="p-gutter-sm md:p-gutter-md border-t border-outline-subtle bg-surface-subtle rounded-b-lg flex flex-col gap-gutter-sm"
      >
        {showVoicePanel && (
          <VoiceInputBar
            voiceState={voiceState}
            speechLocale={speechLocale}
            onDeviceAvailable={onDeviceAvailable}
            transcript={transcript}
            interimTranscript={interimTranscript}
            errorCategory={errorCategory}
            isSubmitting={isSending}
            onStartListening={() => void startListening()}
            onStopListening={stopListening}
            onCancelListening={cancelListening}
            onTranscriptChange={setTranscript}
            onSubmitVoice={handleSubmitVoice}
            onFallbackToTyped={() => {
              cancelListening();
              inputRef.current?.focus();
            }}
          />
        )}

        <div>
          <label
            htmlFor="followup-input"
            className="block font-label text-label-sm text-on-surface-variant mb-1.5"
          >
            {cp.inputLabel}
          </label>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-gutter-xs sm:gap-gutter-sm">
            <input
              ref={inputRef}
              id="followup-input"
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (emptyDraftNotice && e.target.value.trim()) {
                  setEmptyDraftNotice(false);
                }
              }}
              placeholder={cp.placeholder}
              className="w-full sm:flex-1 rounded border border-outline bg-surface px-3 md:px-3.5 py-2 md:py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none min-h-[44px]"
            />
            <button
              type="button"
              disabled={isSending}
              onClick={() =>
                voiceState === 'listening' ? stopListening() : void startListening()
              }
              aria-label={v.micStartAria}
              aria-pressed={voiceState === 'listening'}
              className={`inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded border transition-colors duration-state-change min-h-[44px] disabled:opacity-60 ${
                voiceState === 'listening'
                  ? 'border-primary bg-primary-container text-on-primary-container'
                  : 'border-outline-subtle bg-surface text-on-surface hover:bg-surface-container'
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
              disabled={isSending}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 transition-colors duration-state-change min-h-[44px]"
            >
              <span className="font-label text-label-lg">{cp.sendBtn}</span>
              <MaterialIcon name="send" className="hidden md:inline-block text-[18px]" />
            </button>
          </div>
        </div>

        {emptyDraftNotice && (
          <p className="font-body text-body-sm text-warning">{cp.emptyDraftNotice}</p>
        )}

        {!showVoicePanel && (
          <p className="font-body text-body-sm text-on-surface-variant">
            {v.privacyDisclosure}
          </p>
        )}

        <p className="font-body text-body-sm text-on-surface-variant flex items-center gap-1">
          <MaterialIcon name="shield_lock" className="text-[15px] text-warning shrink-0" />
          <span>{cp.safetyNote}</span>
        </p>
      </form>
    </section>
  );
}
