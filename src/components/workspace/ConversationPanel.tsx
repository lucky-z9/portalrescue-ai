import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import type { ChatMessage, DetectedLanguage } from '../../types/portal';
import { getResponseLanguageLabel } from '../../utils/language';
import { MaterialIcon } from '../MaterialIcon';

interface ConversationPanelProps {
  messages: ChatMessage[];
  detectedLanguage: DetectedLanguage;
  responseLanguage: DetectedLanguage;
  onResponseLanguageChange: (lang: DetectedLanguage) => void;
  onSendMessage: (text: string) => void;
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
  const [draft, setDraft] = useState('');
  const [emptyDraftNotice, setEmptyDraftNotice] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (populatedQuestion !== undefined) {
      setDraft(populatedQuestion);
      if (populatedQuestion) {
        setEmptyDraftNotice(false);
      }
    }
  }, [populatedQuestion]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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
    onSendMessage(trimmed);
    setDraft('');
  };

  return (
    <section
      aria-label="User Conversation"
      className="bg-surface border border-outline-subtle rounded-lg flex flex-col justify-between md:min-h-[680px]"
    >
      {/* Panel Header */}
      <div className="p-gutter-md md:p-gutter-lg border-b border-outline-subtle flex items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-title text-title-md md:text-title-lg text-on-surface">
            Your Problem &amp; Follow-ups
          </h1>
          <span className="font-body text-body-sm text-on-surface-variant">
            Detected language: {getResponseLanguageLabel(detectedLanguage)}
          </span>
        </div>
        <select
          aria-label="Response language"
          value={responseLanguage}
          onChange={(e) =>
            onResponseLanguageChange(e.target.value as DetectedLanguage)
          }
          className="rounded border border-outline-subtle bg-surface-subtle px-2.5 py-1.5 font-label text-label-md text-on-surface focus:border-primary focus:ring-0"
        >
          <option value="hinglish">Hinglish</option>
          <option value="en">English</option>
          <option value="hi">हिंदी (Hindi)</option>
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
              No active conversation
            </p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Type your government portal question below to start a prototype session.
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
            <span className="font-body text-body-sm">
              Processing your message in prototype preview...
            </span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Follow-up Input */}
      <form
        onSubmit={handleSubmit}
        className="p-gutter-sm md:p-gutter-md border-t border-outline-subtle bg-surface-subtle rounded-b-lg"
      >
        <label htmlFor="followup-input" className="sr-only">
          Ask a follow-up question
        </label>
        <div className="flex items-center gap-gutter-sm">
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
            placeholder="Ask a follow-up in Hindi, Hinglish, or English..."
            className="flex-1 rounded border border-outline bg-surface px-3 md:px-3.5 py-2 md:py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none min-h-[44px]"
          />
          <button
            type="submit"
            disabled={isSending}
            className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 transition-colors duration-state-change min-h-[44px]"
          >
            <span className="font-label text-label-lg">Send</span>
            <MaterialIcon name="send" className="hidden md:inline-block text-[18px]" />
          </button>
        </div>
        {emptyDraftNotice && (
          <p className="font-body text-body-sm text-warning mt-1.5">
            Please enter a question or follow-up message before sending.
          </p>
        )}
        <p className="font-body text-body-sm text-on-surface-variant mt-2 flex items-center gap-1">
          <MaterialIcon name="shield_lock" className="text-[15px] text-warning shrink-0" />
          <span>Never share your Aadhaar number, OTP, or password.</span>
        </p>
      </form>
    </section>
  );
}
