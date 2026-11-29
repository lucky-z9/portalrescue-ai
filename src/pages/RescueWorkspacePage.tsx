import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { AgentTimelineCard } from '../components/workspace/AgentTimelineCard';
import { ConversationPanel } from '../components/workspace/ConversationPanel';
import { RescueResultCard } from '../components/workspace/RescueResultCard';
import { ServiceCategoryExamples } from '../components/workspace/ServiceCategoryExamples';
import { WorkspaceHeader } from '../components/workspace/WorkspaceHeader';
import { SERVICE_DISCOVERY_ITEMS } from '../data/landingData';
import {
  ILLUSTRATIVE_WORKSPACE_QUERY,
  INITIAL_SAMPLE_MESSAGES,
  WORKSPACE_STATES,
} from '../data/workspaceData';
import {
  fetchRescuePlan,
  mapApiResponseToWorkspaceContent,
  RescueApiError,
} from '../services/rescueApi';
import type {
  ChatMessage,
  DetectedLanguage,
  RescueApiResponse,
  ServiceCategoryId,
  WorkspaceStateContent,
  WorkspaceVerificationState,
} from '../types/portal';
import { detectInputLanguage } from '../utils/language';

interface LocationState {
  rescueResponse?: RescueApiResponse;
}

function findCategoryById(rawId: string | null) {
  if (!rawId) return null;
  return SERVICE_DISCOVERY_ITEMS.find((item) => item.id === rawId) ?? null;
}

export function RescueWorkspacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navState = location.state as LocationState | null;
  const initialResponseFromNav = navState?.rescueResponse;

  const rawCategory = searchParams.get('category');
  const selectedCategory = findCategoryById(rawCategory);
  const rawQuery = searchParams.get('q')?.trim() ?? '';
  const rawLang = searchParams.get('lang') as DetectedLanguage | null;

  const startedFromCategoryOnly = Boolean(selectedCategory && !rawQuery && !initialResponseFromNav);

  const activeInitialQuery =
    initialResponseFromNav?.query || rawQuery || ILLUSTRATIVE_WORKSPACE_QUERY;

  const inferredLang: DetectedLanguage =
    initialResponseFromNav?.detected_language ||
    (rawLang === 'en' || rawLang === 'hi' || rawLang === 'hinglish'
      ? rawLang
      : detectInputLanguage(activeInitialQuery).code);

  const [backendResult, setBackendResult] = useState<RescueApiResponse | null>(
    initialResponseFromNav ?? null
  );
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
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (initialResponseFromNav) {
      return [
        {
          id: 'nav-q-1',
          sender: 'user',
          label: 'Original Question',
          timestamp: 'Just now',
          text: initialResponseFromNav.query,
        },
        {
          id: 'nav-a-1',
          sender: 'assistant',
          label: 'PortalRescue AI',
          timestamp: 'Just now',
          text: initialResponseFromNav.assistant_message,
        },
      ];
    }
    if (startedFromCategoryOnly) {
      return [];
    }
    return INITIAL_SAMPLE_MESSAGES;
  });
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [mobileTab, setMobileTab] = useState<'plan' | 'chat'>('plan');
  const [isSendingFollowUp, setIsSendingFollowUp] = useState(false);
  const [populatedQuestion, setPopulatedQuestion] = useState<string | undefined>(
    undefined
  );

  const followUpInputRef = useRef<HTMLInputElement | null>(null);
  const consumedNavResponseRef = useRef(Boolean(initialResponseFromNav));

  useEffect(() => {
    document.title = 'PortalRescue AI — Rescue Workspace';
    window.scrollTo(0, 0);
  }, []);

  const loadFromBackend = useCallback(
    async (question: string, preferredLang?: DetectedLanguage) => {
      setIsEmptySession(false);
      setApiErrorMessage(null);
      setActiveState('processing');
      setCheckedSteps({});
      setMessages([
        {
          id: `pending-q-${Date.now()}`,
          sender: 'user',
          label: 'Original Question',
          timestamp: 'Just now',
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
            label: 'Original Question',
            timestamp: 'Just now',
            text: res.query,
          },
          {
            id: `api-a-${Date.now() + 1}`,
            sender: 'assistant',
            label: 'PortalRescue AI',
            timestamp: 'Just now',
            text: res.assistant_message,
          },
        ]);
      } catch (err) {
        const msg =
          err instanceof RescueApiError
            ? err.message
            : 'Unable to reach the FastAPI backend.';
        setBackendResult(null);
        setApiErrorMessage(msg);
        setActiveState('error');
        setMessages([
          {
            id: `err-q-${Date.now()}`,
            sender: 'user',
            label: 'Original Question',
            timestamp: 'Just now',
            text: question,
          },
          {
            id: `err-a-${Date.now() + 1}`,
            sender: 'assistant',
            label: 'PortalRescue AI',
            timestamp: 'Just now',
            text: `Error: ${msg}`,
          },
        ]);
      } finally {
        setPopulatedQuestion('');
      }
    },
    []
  );

  // When navigated directly via ?q=... without pre-fetched state, call POST /api/rescue
  useEffect(() => {
    if (consumedNavResponseRef.current) {
      consumedNavResponseRef.current = false;
      return;
    }
    if (!rawQuery) {
      return;
    }
    const langFromQuery =
      rawLang === 'en' || rawLang === 'hi' || rawLang === 'hinglish'
        ? rawLang
        : undefined;
    void loadFromBackend(rawQuery, langFromQuery);
  }, [rawQuery, rawLang, loadFromBackend]);

  const handleSelectState = (nextState: WorkspaceVerificationState) => {
    setIsEmptySession(false);
    setApiErrorMessage(null);
    setBackendResult(null);
    setActiveState(nextState);
    if (messages.length === 0) {
      setMessages(INITIAL_SAMPLE_MESSAGES);
    }
  };

  const handleClearSession = () => {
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
    const langInfo = detectInputLanguage(question);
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
    setSearchParams(
      { category: 'scholarship', q: ILLUSTRATIVE_WORKSPACE_QUERY, lang: 'hinglish' },
      { replace: true }
    );
  };

  const handleRetryVerification = () => {
    void loadFromBackend(activeInitialQuery, responseLanguage);
  };

  const handleToggleChecklistStep = (stepId: string) => {
    setCheckedSteps((prev) => ({
      ...prev,
      [stepId]: !prev[stepId],
    }));
  };

  const handleSendFollowUp = async (text: string) => {
    const langInfo = detectInputLanguage(text);
    setDetectedLanguage(langInfo.code);
    const wasEmpty = isEmptySession || messages.length === 0;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      label: wasEmpty ? 'Original Question' : 'Follow-up',
      timestamp: 'Just now',
      text,
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsEmptySession(false);
    setIsSendingFollowUp(true);
    setApiErrorMessage(null);

    if (wasEmpty) {
      setActiveState('processing');
    }

    try {
      const res = await fetchRescuePlan({
        question: text,
        language: responseLanguage,
      });

      const assistantReply: ChatMessage = {
        id: `assistant-${Date.now() + 1}`,
        sender: 'assistant',
        label: 'PortalRescue AI',
        timestamp: 'Just now',
        text: res.assistant_message,
      };

      setMessages((prev) => [...prev, assistantReply]);
      setBackendResult(res);
      setActiveState(res.verification_status);
      setCheckedSteps({});
    } catch (err) {
      const errMsg =
        err instanceof RescueApiError
          ? err.message
          : 'Unable to reach the backend service.';
      setApiErrorMessage(errMsg);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-err-${Date.now() + 1}`,
          sender: 'assistant',
          label: 'PortalRescue AI',
          timestamp: 'Just now',
          text: `Error: ${errMsg}`,
        },
      ]);
      if (wasEmpty) {
        setActiveState('error');
      }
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

  const demoNotice = backendResult?.demo_notice ?? 'DEMO MODE — NOT LIVE';

  // Use live backend response when activeState matches it; otherwise show selected preview state
  const currentContent: WorkspaceStateContent =
    backendResult && activeState === backendResult.verification_status
      ? mapApiResponseToWorkspaceContent(backendResult)
      : WORKSPACE_STATES[activeState];

  return (
    <div className="min-h-screen flex flex-col bg-surface-subtle">
      <WorkspaceHeader
        detectedLanguage={detectedLanguage}
        activeState={activeState}
        isEmptySession={isEmptySession}
        onSelectState={handleSelectState}
        onClearSession={handleClearSession}
        mobileTab={mobileTab}
        onMobileTabChange={setMobileTab}
      />

      {/* Visible DEMO MODE — NOT LIVE Banner */}
      <div className="bg-secondary border-b border-outline-subtle">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg py-2 flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm text-on-secondary">
            <MaterialIcon name="info" className="text-[18px] text-primary shrink-0" />
            <p className="font-body text-body-sm">
              <strong className="font-label uppercase tracking-wide">{demoNotice}</strong>
              <span className="hidden sm:inline">
                {' '}
                — Gemini and Scrapingdog APIs are not connected yet. Sample guidance uses Preview status only.
              </span>
            </p>
          </div>
          <span className="px-2 py-0.5 rounded bg-surface border border-outline-subtle font-mono text-mono-sm text-on-surface-variant">
            {isEmptySession ? 'READY' : currentContent.badgeText}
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
            onSendMessage={handleSendFollowUp}
            isSending={isSendingFollowUp}
            inputRef={followUpInputRef}
            populatedQuestion={populatedQuestion}
          />
        </div>

        {/* RIGHT PANEL: LIVE AGENT ACTIVITY & RESULTS */}
        <section
          aria-label="Live Agent Activity and Rescue Plan"
          className={`lg:col-span-7 flex-col gap-gutter-md md:gap-gutter-lg ${
            mobileTab === 'plan' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Mobile Original Question Pill */}
          {!isEmptySession && (
            <div className="md:hidden bg-secondary text-on-secondary rounded-lg p-gutter-md">
              <span className="font-label text-label-sm uppercase text-on-primary-container">
                Your Question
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
                Boolean(backendResult && !backendResult.is_sample_match)
              }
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
            demoNotice={demoNotice}
            onLoadSample={handleLoadSample}
            onRetryVerification={handleRetryVerification}
            onAskFollowUp={handleAskFollowUpFocus}
          />
        </section>
      </main>
    </div>
  );
}
