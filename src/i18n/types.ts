import type {
  AboutPillarItem,
  AgentTimelineStep,
  DisruptionCategory,
  DisruptionItem,
  DisruptionSourceType,
  ExampleQueryChip,
  ExploreCategoryItem,
  HowItWorksStep,
  OfficialSourceReference,
  PortalReachabilityStatus,
  PortalScraperHealthStatus,
  RescueChecklistItem,
  ServiceDiscoveryItem,
} from '../types/portal';

export type UiLanguage = 'en' | 'hi' | 'te' | 'as' | 'bn' | 'mr';

export interface LanguageOption {
  code: UiLanguage;
  nativeName: string;
  englishName: string;
  shortLabel: string;
}

export interface LocalizedWorkspacePreviewState {
  label: string;
  badgeText: string;
  badgeIcon: string;
  badgeClasses: string;
  title: string;
  explanationHeading: string;
  explanation: string;
  timelineTimestamp: string;
  timelineSteps: AgentTimelineStep[];
  checklist: RescueChecklistItem[];
  requiredDetails: string;
  warningText: string;
  sources: OfficialSourceReference[];
}

export interface TranslationDictionary {
  code: UiLanguage;
  nativeName: string;
  common: {
    brandName: string;
    retry: string;
    refresh: string;
    close: string;
    clear: string;
    backHome: string;
    openOfficialSource: string;
    visitOfficialWebsite: string;
    msUnit: string;
    httpPrefix: string;
    errorPrefix: string;
    justNow: string;
    bhashiniPendingBadge: string;
    bhashiniPendingNote: string;
  };
  nav: {
    home: string;
    services: string;
    howItWorks: string;
    portalHealth: string;
    about: string;
    nearbyServices: string;
    getHelp: string;
    languageLabel: string;
    selectLanguageAria: string;
    openMenuAria: string;
    closeMenuAria: string;
  };
  hero: {
    badgeDesktop: string;
    badgeMobile: string;
    heading: string;
    subcopy: string;
    inputLabel: string;
    placeholder: string;
    voiceButtonLabel: string;
    voiceButtonAria: string;
    voicePlannedNotice: string;
    dismissVoiceNoticeAria: string;
    safetyNote: string;
    submitBtn: string;
    submittingBtn: string;
    tryAsking: string;
    emptyWarning: string;
    autoDetectPill: string;
    detectedPrefix: string;
    chips: ExampleQueryChip[];
  };
  guidancePreview: {
    eyebrow: string;
    headingDesktop: string;
    headingMobile: string;
    disclaimerDesktop: string;
    disclaimerMobile: string;
    userQuestionLabel: string;
    detectedBadge: string;
    understandingHeading: string;
    officialSaysHeading: string;
    importantWarningPrefix: string;
    recommendedStepsHeading: string;
    recommendedStepsMobileHeading: string;
    previewBadge: string;
    viewOfficialSource: string;
    openPreview: string;
    sourcePrefix: string;
    sampleQuestion: string;
    sampleUnderstanding: string;
    sampleOfficialSays: string;
    sampleWarning: string;
    steps: {
      number: number;
      title: string;
      description: string;
    }[];
    sourceCard: {
      eyebrow: string;
      title: string;
      domain: string;
      updateNote: string;
    };
  };
  serviceDiscovery: {
    eyebrow: string;
    heading: string;
    subcopyDesktop: string;
    subcopyMobile: string;
    exploreCta: string;
    items: ServiceDiscoveryItem[];
  };
  howItWorks: {
    eyebrow: string;
    heading: string;
    stepPrefix: string;
    steps: HowItWorksStep[];
  };
  portalHealth: {
    eyebrow: string;
    heading: string;
    subcopy: string;
    lastRefreshedLabel: string;
    checkingPortals: string;
    notCheckedYet: string;
    refreshBtn: string;
    checkingBtn: string;
    retryBtn: string;
    lastCheckedLabel: string;
    checkedPrefix: string;
    accessibilityLabel: string;
    accessibilityNoteDesktop: string;
    accessibilityNoteMobile: string;
    defaultDetail: string;
    fallbackError: string;
    overallHealthyLabel: string;
    overallPartialLabel: string;
    overallDegradedLabel: string;
    overallCheckingLabel: string;
    verifiedSummaryLabel: string;
    directCheckLabel: string;
    scraperCheckLabel: string;
    responseTimeLabel: string;
    pendingLabel: string;
    scraperStatusLabels: Record<PortalScraperHealthStatus, string>;
    statusLabels: Record<PortalReachabilityStatus, string>;
    portalNames: {
      uidai: string;
      incometax: string;
      nsp: string;
      umang: string;
      parivahan: string;
      pm_kisan: string;
    };
  };
  disruptionFeed: {
    eyebrow: string;
    heading: string;
    subcopy: string;
    viewAllBtn: string;
    loadLiveBtn: string;
    refreshBtn: string;
    loadingText: string;
    lastFetchedLabel: string;
    cacheFreshLabel: string;
    cacheCachedLabel: string;
    readyTitle: string;
    readyDetail: string;
    demoToggleShowBtn: string;
    demoToggleHideBtn: string;
    demoActiveNotice: string;
    notConnectedTitle: string;
    notConnectedDetail: string;
    sampleBannerContinuation: string;
    searchPlaceholder: string;
    searchAriaLabel: string;
    searchLiveBtn: string;
    portalFilterLabel: string;
    portalFilterAriaLabel: string;
    sourceFilterLabel: string;
    sourceFilterAriaLabel: string;
    categoryAriaLabel: string;
    resetFiltersBtn: string;
    retryBtn: string;
    errorFallback: string;
    noteText: string;
    emptyAnnouncementsHeading: string;
    emptyDefaultHeading: string;
    emptyBody: string;
    sampleBadgePrefix: string;
    portalLabel: string;
    sourceLabel: string;
    publishedDateLabel: string;
    eventDateLabel: string;
    dateUnavailable: string;
    openInWorkspace: string;
    originalSource: string;
    tabs: { id: DisruptionCategory; label: string }[];
    sourceTypes: { id: DisruptionSourceType; label: string }[];
    portalOptions: { id: string; label: string }[];
    samples: DisruptionItem[];
  };
  nearbyServices: {
    eyebrow: string;
    heading: string;
    subcopy: string;
    plannedBadge: string;
    locationInputLabel: string;
    locationPlaceholder: string;
    searchSoonBtn: string;
    locationPendingNotice: string;
    cards: {
      id: string;
      icon: string;
      title: string;
      description: string;
      servicesNote: string;
    }[];
  };
  exploreServices: {
    eyebrow: string;
    headingDesktop: string;
    headingMobile: string;
    relatedLabel: string;
    exploreBtn: string;
    categories: ExploreCategoryItem[];
  };
  about: {
    eyebrow: string;
    heading: string;
    description: string;
    independenceLabel: string;
    independenceStatement: string;
    pillars: AboutPillarItem[];
  };
  footer: {
    description: string;
    navHeading: string;
    categoriesHeading: string;
    safetyHeading: string;
    categoryItems: string[];
    safetyItems: string[];
    aboutContactLink: string;
    disclaimer: string;
    copyright: string;
  };
  workspace: {
    header: {
      home: string;
      title: string;
      previewStateLabel: string;
      languageLabel: string;
      mobilePlanTab: string;
      mobileChatTab: string;
      emptyBtn: string;
    };
    stateLabels: {
      preview: string;
      partial: string;
      unconfirmed: string;
      processing: string;
      error: string;
    };
    banners: {
      demoNotice: string;
      demoDetail: string;
      evidenceOnlyNotice: string;
      evidenceOnlyDetail: string;
      liveAiNotice: string;
      liveAiDetail: string;
      processingNotice: string;
      processingDetail: string;
      errorNotice: string;
      readyBadge: string;
    };
    examples: {
      servicesLabel: string;
      hideExamples: string;
      examplePromptHint: string;
      askQuestionBtn: string;
      checkingBtn: string;
    };
    conversation: {
      heading: string;
      detectedLanguageLabel: string;
      responseLanguageLabel: string;
      responseLangOptions: {
        hinglish: string;
        en: string;
        hi: string;
      };
      emptyHeading: string;
      emptySubcopy: string;
      processingMessage: string;
      inputLabel: string;
      placeholder: string;
      voiceBtnLabel: string;
      voiceBtnAria: string;
      voicePlannedNotice: string;
      sendBtn: string;
      emptyDraftNotice: string;
      safetyNote: string;
      originalQuestionLabel: string;
      followupLabel: string;
      assistantLabel: string;
      justNowLabel: string;
    };
    timeline: {
      heading: string;
      mobileLiveStepsSuffix: string;
      mobileDemoUnconnected: string;
      mobileDemoSummaryLines: string[];
    };
    resultCard: {
      eyebrowRescuePlan: string;
      eyebrowEvidence: string;
      yourQuestionMobileLabel: string;
      emptyHeadingNoActive: string;
      emptyHeadingCategorySelected: string;
      emptySubcopyCategory: string;
      emptySubcopyDefault: string;
      loadSampleBtn: string;
      processingText: string;
      errorHelperLive: string;
      errorHelperPreview: string;
      retryBtn: string;
      insufficientEvidenceHeading: string;
      rejectedUrlsNote: string;
      previewDemoBtn: string;
      recommendedStepsHeading: string;
      completedSuffix: string;
      portalPillPrefix: string;
      errorPillPrefix: string;
      evidencePillPrefix: string;
      extractedWebpageHeading: string;
      pagesExtractedSuffix: string;
      publishedUpdatedLabel: string;
      headingsLabel: string;
      showFullContentBtn: string;
      showLessBtn: string;
      searchSnippetsHeading: string;
      snippetsOnlyHint: string;
      officialResultsSuffix: string;
      unavailableExtractionsHeading: string;
      clarificationsHeading: string;
      requiredDetailsHeading: string;
      importantWarningPrefix: string;
      officialSourcesHeading: string;
      sampleSourcesHeading: string;
      openOfficialSourceBtn: string;
      copyEvidenceBtn: string;
      copyGuidanceBtn: string;
      copiedBtn: string;
      askFollowUpBtn: string;
      extractionStatusLabels: {
        extracted: string;
        snippet_only: string;
        blocked: string;
        timed_out: string;
        empty_content: string;
        extraction_failed: string;
      };
      verificationLabels: Record<string, string>;
      structured: {
        problemHeading: string;
        categoryLabel: string;
        serviceLabel: string;
        reportedIssueLabel: string;
        addressesProblemYes: string;
        addressesProblemNo: string;
        evidenceSummaryHeading: string;
        sourceKindLabels: {
          extracted_webpage: string;
          search_snippet: string;
          mixed: string;
          demo_sample: string;
          none: string;
        };
        conflictWarningHeading: string;
        homepageWarningHeading: string;
        duplicatesRemovedNote: string;
        nextStepsHeading: string;
        sourceSupportPrefix: string;
        stepEvidenceLabels: {
          full_webpage: string;
          search_snippet: string;
          demo_sample: string;
        };
        noStepsNotice: string;
        requirementsHeading: string;
        warningsHeading: string;
        evidenceStatusHeading: string;
        clarificationNeededHeading: string;
        statusLabels: {
          'Official information extracted': string;
          'Official search snippet only': string;
          'Insufficient evidence': string;
          'Conflicting official information': string;
          'Source unavailable': string;
        };
      };
    };
    initialSampleMessages: {
      userText: string;
      assistantText: string;
      timestamp: string;
    };
    states: {
      preview: LocalizedWorkspacePreviewState;
      partial: LocalizedWorkspacePreviewState;
      unconfirmed: LocalizedWorkspacePreviewState;
      processing: LocalizedWorkspacePreviewState;
      error: LocalizedWorkspacePreviewState;
    };
  };
  errors: {
    backendUnreachable: string;
    unexpectedError: string;
    portalHealthUnreachable: string;
    backendStatusPrefix: string;
    portalHealthStatusPrefix: string;
  };
  languageLabels: {
    en: string;
    hi: string;
    hinglish: string;
    te: string;
    as: string;
    bn: string;
    mr: string;
  };
  voice: {
    micStartBtn: string;
    micStartAria: string;
    micStopBtn: string;
    micCancelBtn: string;
    micRetryBtn: string;
    submitVoiceBtn: string;
    useTypedBtn: string;
    transcriptLabel: string;
    transcriptPlaceholder: string;
    listeningBanner: string;
    privacyDisclosure: string;
    modeLocalBadge: string;
    modeRemoteBadge: string;
    states: {
      ready: string;
      listening: string;
      processing_speech: string;
      transcript_ready: string;
      submitting: string;
      speaking: string;
      paused: string;
      completed: string;
      idle: string;
      error: string;
    };
    errors: {
      not_supported: string;
      permission_denied: string;
      language_not_supported: string;
      no_speech: string;
      network: string;
      audio_capture: string;
      aborted: string;
      synthesis_unsupported: string;
      voice_unavailable: string;
      playback_interrupted: string;
      unknown: string;
    };
    output: {
      heading: string;
      listenBtn: string;
      playBtn: string;
      pauseBtn: string;
      resumeBtn: string;
      stopBtn: string;
      replayBtn: string;
      showTranscriptBtn: string;
      hideTranscriptBtn: string;
      spokenTextLabel: string;
      matchedVoiceLabel: string;
      modeVoiceNotice: string;
      modeTypedNotice: string;
      problemPrefix: string;
      solutionPrefix: string;
      warningsPrefix: string;
      evidenceSufficientLabel: string;
      evidencePartialLabel: string;
      evidenceInsufficientLabel: string;
    };
  };
}
