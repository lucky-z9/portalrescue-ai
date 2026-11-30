import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { VoiceOutputPlayer } from '../components/voice/VoiceOutputPlayer';
import { AgentTimelineCard } from '../components/workspace/AgentTimelineCard';
import { ConversationPanel } from '../components/workspace/ConversationPanel';
import { RescueResultCard } from '../components/workspace/RescueResultCard';
import { ServiceCategoryExamples } from '../components/workspace/ServiceCategoryExamples';
import { WorkspaceHeader } from '../components/workspace/WorkspaceHeader';
import { ILLUSTRATIVE_WORKSPACE_QUERY } from '../data/workspaceData';
import { useVoiceSynthesis } from '../hooks/useVoiceSynthesis';
import { useTranslation } from '../i18n/LanguageContext';
import {
  fetchRescuePlan,
  mapApiResponseToWorkspaceContent,
  RescueApiError,
} from '../services/rescueApi';
import type {
  ChatMessage,
  DetectedLanguage,
  InputModality,
  RescueApiResponse,
  ServiceCategoryId,
  WorkspaceStateContent,
  WorkspaceVerificationState,
} from '../types/portal';
import { detectInputLanguage } from '../utils/language';
import {
  buildSpeakableResponseText,
  buildSpeakableWorkspaceContentText,
} from '../utils/speechText';

interface LocationState {
  rescueResponse?: RescueApiResponse;
  inputMode?: InputModality;
}

export function RescueWorkspacePage() {
  const { language, t, fontClass } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navState = location.state as LocationState | null;
  const initialResponseFromNav = navState?.rescueResponse;
  const initialInputModality: InputModality = navState?.inputMode ?? 'typed';

  const rawCategory = searchParams.get('category');
  const selectedCategory = rawCategory
    ? t.serviceDiscovery.items.find((item) => item.id === rawCategory) ?? null
    : null;
  const rawQuery = searchParams.get('q')?.trim() ?? '';
  const rawLang = searchParams.get('lang') as DetectedLanguage | null;

  const startedFromCategoryOnly = Boolean(
    selectedCategory && !rawQuery && !initialResponseFromNav
  );

  const activeInitialQuery =
    initialResponseFromNav?.query || rawQuery || ILLUSTRATIVE_WORKSPACE_QUERY;

  const inferredLang: DetectedLanguage =
    initialResponseFromNav?.detected_language ||
    (rawLang === 'en' || rawLang === 'hi' || rawLang === 'hinglish'
      ? rawLang
      : detectInputLanguage(activeInitialQuery, t, language).code);

  const [backendResult, setBackendResult] = useState<RescueApiResponse | null>(
    initialResponseFromNav ?? null
  );
  const [submissionModality, setSubmissionModality] =
    useState<InputModality>(initialInputModality);
  const [activeState, setActiveState] = useState<WorkspaceVerificationState>(
    initialResponseFromNav
      ? initialResponseFromNav.verification_status
      : rawQuery
      ? 'processing'
      : 'preview'
  );
  const [isEmptySession, setIsEmptySession] = useState(startedFromCategoryOnly);
  const [apiErrorMessage, setApiErrorMessage] = useState<string | null>(null);
  const [detectedLanguage, setDetectedLanguage] =
    useState<DetectedLanguage>(inferredLang);
  const [responseLanguage, setResponseLanguage] =
    useState<DetectedLanguage>(
      initialResponseFromNav?.response_language ?? inferredLang
    );

  const {
    matchedVoice,
    playbackState,
    errorCategory: synthErrorCategory,
    play: playSpeech,
    pause: pauseSpeech,
    resume: resumeSpeech,
    stop: stopSpeech,
  } = useVoiceSynthesis();

  const buildSampleMessages = useCallback((): ChatMessage[] => {
    const sample = t.workspace.initialSampleMessages;
    return [
      {
        id: 'msg-1',
        sender: 'user',
        label: t.workspace.conversation.originalQuestionLabel,
        timestamp: sample.timestamp,
        text: sample.userText,
        isSample: true,
      },
      {
        id: 'msg-2',
        sender: 'assistant',
        label: t.workspace.conversation.assistantLabel,
        timestamp: sample.timestamp,
        text: sample.assistantText,
        isSample: true,
      },
    ];
  }, [t]);

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (initialResponseFromNav) {
      return [
        {
          id: 'nav-q-1',
          sender: 'user',
          label: t.workspace.conversation.originalQuestionLabel,
          timestamp: t.workspace.conversation.justNowLabel,
          text: initialResponseFromNav.query,
        },
        {
          id: 'nav-a-1',
          sender: 'assistant',
          label: t.workspace.conversation.assistantLabel,
          timestamp: t.workspace.conversation.justNowLabel,
          text: initialResponseFromNav.assistant_message,
        },
      ];
    }
    if (startedFromCategoryOnly) {
      return [];
    }
    return buildSampleMessages();
  });

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length > 0 && prev.every((m) => m.isSample)) {
        return buildSampleMessages();
      }
      return prev;
    });
  }, [buildSampleMessages]);

  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [mobileTab, setMobileTab] = useState<'plan' | 'chat'>('plan');
  const [isSendingFollowUp, setIsSendingFollowUp] = useState(false);
  const [populatedQuestion, setPopulatedQuestion] = useState<string | undefined>(
    undefined
  );

  const followUpInputRef = useRef<HTMLInputElement | null>(null);
  const navHandledQueryRef = useRef<string | null>(
    initialResponseFromNav ? rawQuery : null
  );
  const lastSpokenResultRef = useRef<RescueApiResponse | null>(null);
  const prevUiLanguageRef = useRef(language);

  useEffect(() => {
    return () => {
      lastSpokenResultRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (prevUiLanguageRef.current !== language) {
      prevUiLanguageRef.current = language;
      stopSpeech();
    }
  }, [language, stopSpeech]);

  const isLiveResult = Boolean(backendResult && !backendResult.demo_mode);
  const wb = t.workspace.banners;

  const localizedPreviewState =
    t.workspace.states[activeState === 'supported' ? 'preview' : activeState];

  const displayableApiResult =
    backendResult && activeState === backendResult.verification_status
      ? backendResult
      : null;

  const currentContent: WorkspaceStateContent = displayableApiResult
    ? mapApiResponseToWorkspaceContent(displayableApiResult)
    : {
        state: activeState,
        ...localizedPreviewState,
      };

  const speakablePayload = useMemo(() => {
    if (displayableApiResult) {
      return buildSpeakableResponseText(displayableApiResult, language, t);
    }
    if (
      !isEmptySession &&
      activeState !== 'processing' &&
      activeState !== 'error' &&
      (currentContent.explanation || currentContent.checklist.length > 0)
    ) {
      return buildSpeakableWorkspaceContentText(currentContent, language, t);
    }
    return null;
  }, [displayableApiResult, isEmptySession, activeState, currentContent, language, t]);

  // Enforce strict modality matching: only auto-speak when a new /api/rescue result arrives from a voice query
  useEffect(() => {
    if (
      submissionModality === 'voice' &&
      displayableApiResult &&
      speakablePayload &&
      lastSpokenResultRef.current !== displayableApiResult
    ) {
      lastSpokenResultRef.current = displayableApiResult;
      playSpeech(speakablePayload.text, speakablePayload.speechLocale);
    }
  }, [submissionModality, displayableApiResult, speakablePayload, playSpeech]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `${t.common.brandName} — ${t.workspace.header.title}`;
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }
  }, [t.common.brandName, t.workspace.header.title]);

  const loadFromBackend = useCallback(
    async (
      question: string,
      preferredLang?: DetectedLanguage,
      modality: InputModality = 'typed'
    ) => {
      stopSpeech();
      setSubmissionModality(modality);
      setIsEmptySession(false);
      setApiErrorMessage(null);
      setActiveState('processing');
      setCheckedSteps({});
      setMessages([
        {
          id: `pending-q-${Date.now()}`,
          sender: 'user',
          label: t.workspace.conversation.originalQuestionLabel,
          timestamp: t.workspace.conversation.justNowLabel,
          text: question,
        },
      ]);

      try {
        const res = await fetchRescuePlan({
          question,
          language: preferredLang,
        });
        setBackendResult(res);
        setDetectedLanguage(res.detected_language);
        setResponseLanguage(res.response_language);
        setActiveState(res.verification_status);
        setMessages([
          {
            id: `api-q-${Date.now()}`,
            sender: 'user',
            label: t.workspace.conversation.originalQuestionLabel,
            timestamp: t.workspace.conversation.justNowLabel,
            text: res.query,
          },
          {
            id: `api-a-${Date.now() + 1}`,
            sender: 'assistant',
            label: t.workspace.conversation.assistantLabel,
            timestamp: t.workspace.conversation.justNowLabel,
            text: res.assistant_message,
          },
        ]);
      } catch (err) {
        const msg =
          err instanceof RescueApiError
            ? err.errorKind === 'network'
              ? t.errors.backendUnreachable
              : err.message
            : t.errors.unexpectedError;
        setBackendResult(null);
        setApiErrorMessage(msg);
        setActiveState('error');
        setMessages([
          {
            id: `err-q-${Date.now()}`,
            sender: 'user',
            label: t.workspace.conversation.originalQuestionLabel,
            timestamp: t.workspace.conversation.justNowLabel,
            text: question,
          },
          {
            id: `err-a-${Date.now() + 1}`,
            sender: 'assistant',
            label: t.workspace.conversation.assistantLabel,
            timestamp: t.workspace.conversation.justNowLabel,
            text: `${t.common.errorPrefix}: ${msg}`,
          },
        ]);
      } finally {
        setPopulatedQuestion('');
      }
    },
    [stopSpeech, t]
  );

  useEffect(() => {
    if (!rawQuery) {
      navHandledQueryRef.current = null;
      return;
    }
    if (navHandledQueryRef.current === rawQuery) {
      return;
    }
    navHandledQueryRef.current = null;
    const langFromQuery =
      rawLang === 'en' || rawLang === 'hi' || rawLang === 'hinglish'
        ? rawLang
        : undefined;
    void loadFromBackend(rawQuery, langFromQuery, 'typed');
  }, [rawQuery, rawLang, loadFromBackend]);

  const handleSelectState = (nextState: WorkspaceVerificationState) => {
    stopSpeech();
    setSubmissionModality('typed');
    setIsEmptySession(false);
    setApiErrorMessage(null);
    setBackendResult(null);
    setActiveState(nextState);
    if (messages.length === 0) {
      setMessages(buildSampleMessages());
    }
  };

  const handleClearSession = () => {
    stopSpeech();
    setSubmissionModality('typed');
    setIsEmptySession(true);
    setApiErrorMessage(null);
    setBackendResult(null);
    setMessages([]);
    setCheckedSteps({});
    setPopulatedQuestion('');
    if (selectedCategory) {
      setSearchParams({ category: selectedCategory.id }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const handleSelectCategory = (categoryId: ServiceCategoryId | null) => {
    stopSpeech();
    const nextParams = new URLSearchParams(searchParams);
    if (categoryId) {
      nextParams.set('category', categoryId);
      if (!rawQuery) {
        setIsEmptySession(true);
        setBackendResult(null);
        setMessages([]);
      }
    } else {
      nextParams.delete('category');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleSelectExampleQuestion = (question: string) => {
    stopSpeech();
    setSubmissionModality('typed');
    const langInfo = detectInputLanguage(question, t, language);
    setDetectedLanguage(langInfo.code);
    setResponseLanguage(langInfo.code);
    setPopulatedQuestion(question);

    const nextParams = new URLSearchParams(searchParams);
    if (selectedCategory) {
      nextParams.set('category', selectedCategory.id);
    }
    nextParams.set('q', question);
    nextParams.set('lang', langInfo.code);
    setSearchParams(nextParams, { replace: true });
  };

  const handleLoadSample = () => {
    stopSpeech();
    setSubmissionModality('typed');
    setIsEmptySession(false);
    setApiErrorMessage(null);
    setBackendResult(null);
    setCheckedSteps({});
    setActiveState('preview');
    setDetectedLanguage('hinglish');
    setResponseLanguage('hinglish');
    setMessages(buildSampleMessages());
    setSearchParams({}, { replace: true });
  };

  const handleRetryVerification = () => {
    const questionToRetry =
      backendResult?.query ||
      [...messages].reverse().find((m) => m.sender === 'user')?.text ||
      activeInitialQuery;
    void loadFromBackend(questionToRetry, responseLanguage, submissionModality);
  };

  const handleToggleChecklistStep = (stepId: string) => {
    setCheckedSteps((prev) => ({
      ...prev,
      [stepId]: !prev[stepId],
    }));
  };

  const handleSendFollowUp = async (
    text: string,
    modality: InputModality = 'typed'
  ) => {
    stopSpeech();
    setSubmissionModality(modality);

    const langInfo = detectInputLanguage(text, t, language);
    setDetectedLanguage(langInfo.code);
    const wasEmpty = isEmptySession || messages.length === 0;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      label: wasEmpty
        ? t.workspace.conversation.originalQuestionLabel
        : t.workspace.conversation.followupLabel,
      timestamp: t.workspace.conversation.justNowLabel,
      text,
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsEmptySession(false);
    setIsSendingFollowUp(true);
    setApiErrorMessage(null);
    setActiveState('processing');

    try {
      const res = await fetchRescuePlan({
        question: text,
        language: responseLanguage,
      });

      const assistantReply: ChatMessage = {
        id: `assistant-${Date.now() + 1}`,
        sender: 'assistant',
        label: t.workspace.conversation.assistantLabel,
        timestamp: t.workspace.conversation.justNowLabel,
        text: res.assistant_message,
      };

      setMessages((prev) => [...prev, assistantReply]);
      setBackendResult(res);
      setActiveState(res.verification_status);
      setCheckedSteps({});
    } catch (err) {
      const errMsg =
        err instanceof RescueApiError
          ? err.errorKind === 'network'
            ? t.errors.backendUnreachable
            : err.message
          : t.errors.unexpectedError;
      setBackendResult(null);
      setApiErrorMessage(errMsg);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-err-${Date.now() + 1}`,
          sender: 'assistant',
          label: t.workspace.conversation.assistantLabel,
          timestamp: t.workspace.conversation.justNowLabel,
          text: `${t.common.errorPrefix}: ${errMsg}`,
        },
      ]);
      setActiveState('error');
    } finally {
      setIsSendingFollowUp(false);
    }
  };

  const handleAskFollowUpFocus = () => {
    setMobileTab('chat');
    window.setTimeout(() => {
      followUpInputRef.current?.focus();
    }, 50);
  };

  const bannerTitle =
    activeState === 'processing'
      ? wb.processingNotice
      : activeState === 'error' && apiErrorMessage
      ? wb.errorNotice
      : isLiveResult && backendResult?.evidence_only
      ? wb.evidenceOnlyNotice
      : isLiveResult
      ? wb.liveAiNotice
      : wb.demoNotice;

  const bannerDetail =
    activeState === 'processing'
      ? wb.processingDetail
      : isLiveResult && backendResult?.evidence_only
      ? wb.evidenceOnlyDetail
      : isLiveResult
      ? wb.liveAiDetail
      : wb.demoDetail;

  const displayBadgeText = isEmptySession
    ? wb.readyBadge
    : t.workspace.resultCard.verificationLabels[currentContent.badgeText] ??
      currentContent.badgeText;

  const showVoicePlayer = Boolean(speakablePayload);

  const voicePlayerSlot =
    showVoicePlayer && speakablePayload ? (
      <VoiceOutputPlayer
        inputModality={displayableApiResult ? submissionModality : 'typed'}
        playbackState={playbackState}
        matchedVoice={matchedVoice}
        errorCategory={synthErrorCategory}
        spokenText={speakablePayload.text}
        speechLocale={speakablePayload.speechLocale}
        onPlay={() =>
          playSpeech(speakablePayload.text, speakablePayload.speechLocale)
        }
        onPause={pauseSpeech}
        onResume={resumeSpeech}
        onStop={stopSpeech}
        onReplay={() =>
          playSpeech(speakablePayload.text, speakablePayload.speechLocale)
        }
      />
    ) : null;

  return (
    <div className={`min-h-screen flex flex-col bg-surface-subtle ${fontClass}`}>
      <WorkspaceHeader
        activeState={activeState}
        isEmptySession={isEmptySession}
        onSelectState={handleSelectState}
        onClearSession={handleClearSession}
        mobileTab={mobileTab}
        onMobileTabChange={setMobileTab}
      />

      {/* Visible Mode Banner */}
      <div className="bg-secondary border-b border-outline-subtle">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg py-2 flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm text-on-secondary">
            <MaterialIcon name="info" className="text-[18px] text-primary shrink-0" />
            <p className="font-body text-body-sm">
              <strong className="font-label uppercase tracking-wide">{bannerTitle}</strong>
              <span className="hidden sm:inline"> {bannerDetail}</span>
            </p>
          </div>
          <span className="px-2 py-0.5 rounded bg-surface border border-outline-subtle font-mono text-mono-sm text-on-surface-variant">
            {displayBadgeText}
          </span>
        </div>
      </div>

      {/* Selected Service Category & Example Questions */}
      <div
        className={`max-w-7xl w-full mx-auto px-gutter-md pt-gutter-md md:px-gutter-lg md:pt-gutter-lg ${
          mobileTab === 'plan' ? 'block' : 'hidden lg:block'
        }`}
      >
        <ServiceCategoryExamples
          selectedCategory={selectedCategory}
          onSelectCategory={handleSelectCategory}
          onSelectExampleQuestion={handleSelectExampleQuestion}
          isSubmitting={activeState === 'processing' || isSendingFollowUp}
          activeQuery={rawQuery}
        />
      </div>

      {/* TWO-COLUMN DESKTOP / TABBED MOBILE WORKSPACE */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md py-gutter-md md:px-gutter-lg md:py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-md md:gap-gutter-lg items-start">
        {/* LEFT PANEL: USER CONVERSATION */}
        <div
          className={`lg:col-span-5 ${
            mobileTab === 'chat' ? 'block' : 'hidden lg:block'
          }`}
        >
          <ConversationPanel
            messages={messages}
            detectedLanguage={detectedLanguage}
            responseLanguage={responseLanguage}
            onResponseLanguageChange={setResponseLanguage}
            onSendMessage={(text, modality) => void handleSendFollowUp(text, modality)}
            isSending={isSendingFollowUp}
            inputRef={followUpInputRef}
            populatedQuestion={populatedQuestion}
          />
        </div>

        {/* RIGHT PANEL: LIVE AGENT ACTIVITY & RESULTS */}
        <section
          aria-label={t.workspace.timeline.heading}
          className={`lg:col-span-7 flex-col gap-gutter-md md:gap-gutter-lg ${
            mobileTab === 'plan' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Mobile Original Question Pill */}
          {!isEmptySession && (
            <div className="md:hidden bg-secondary text-on-secondary rounded-lg p-gutter-md">
              <span className="font-label text-label-sm uppercase text-on-primary-container">
                {t.workspace.resultCard.yourQuestionMobileLabel}
              </span>
              <p className="font-body text-body-md mt-0.5">{activeInitialQuery}</p>
            </div>
          )}

          {/* Progress Timeline Card */}
          {!isEmptySession && (
            <AgentTimelineCard
              steps={currentContent.timelineSteps}
              timestampLabel={currentContent.timelineTimestamp}
              isCustomUnconnectedQuery={
                Boolean(
                  backendResult &&
                    backendResult.demo_mode &&
                    !backendResult.is_sample_match
                )
              }
              isLiveMode={isLiveResult && activeState !== 'processing'}
            />
          )}

          {/* Rescue Result Card */}
          <RescueResultCard
            content={currentContent}
            checkedSteps={checkedSteps}
            onToggleStep={handleToggleChecklistStep}
            isEmptySession={isEmptySession}
            selectedCategoryTitle={selectedCategory?.title}
            apiErrorMessage={apiErrorMessage}
            demoNotice={bannerTitle}
            voicePlayerSlot={voicePlayerSlot}
            onLoadSample={handleLoadSample}
            onRetryVerification={handleRetryVerification}
            onAskFollowUp={handleAskFollowUpFocus}
          />
        </section>
      </main>
    </div>
  );
}
