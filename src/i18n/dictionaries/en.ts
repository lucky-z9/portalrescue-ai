import type { TranslationDictionary } from '../types';

export const EN_DICTIONARY: TranslationDictionary = {
  code: 'en',
  nativeName: 'English',
  common: {
    brandName: 'PortalRescue AI',
    retry: 'Retry',
    refresh: 'Refresh',
    close: 'Close',
    clear: 'Clear',
    backHome: 'Home',
    openOfficialSource: 'Open official source',
    visitOfficialWebsite: 'Visit Official Website',
    msUnit: 'ms',
    httpPrefix: 'HTTP',
    errorPrefix: 'Error',
    justNow: 'Just now',
    bhashiniPendingBadge: 'Dynamic translation pending BHASHINI integration',
    bhashiniPendingNote:
      'Live portal pages and snippets are shown in their original retrieved language. Automatic translation of live webpage evidence is pending BHASHINI integration.',
  },
  nav: {
    home: 'Home',
    services: 'Services',
    howItWorks: 'How It Works',
    portalHealth: 'Portal Health',
    about: 'About',
    nearbyServices: 'Nearby Help',
    getHelp: 'Get Help',
    languageLabel: 'Language',
    selectLanguageAria: 'Select website language',
    openMenuAria: 'Open navigation menu',
    closeMenuAria: 'Close navigation menu',
  },
  hero: {
    badgeDesktop: 'Available in English, हिंदी, తెలుగు, অসমীয়া, বাংলা & मराठी',
    badgeMobile: '6 Indian Languages',
    heading: 'Government portals confusing you? Let’s make things easier.',
    subcopy:
      'Describe your problem in simple words. PortalRescue AI finds official .gov.in information and shows clear next steps.',
    inputLabel: 'Type your portal problem',
    placeholder:
      'Describe your problem... e.g. NSP face authentication Error 904 with AadhaarFaceRD.',
    voiceButtonLabel: 'Voice (Soon)',
    voiceButtonAria: 'Voice input coming soon (not active in this phase)',
    voicePlannedNotice:
      'Voice input is planned for a future update. Please type your problem in your own words above.',
    dismissVoiceNoticeAria: 'Dismiss voice input notice',
    safetyNote: 'Never share your Aadhaar number, OTP, or password.',
    submitBtn: 'Find Official Help',
    submittingBtn: 'Checking...',
    tryAsking: 'Try asking:',
    emptyWarning:
      'Please type your portal problem or pick an example below before searching.',
    autoDetectPill: 'Input: Type your question simply',
    detectedPrefix: 'Detected script',
    chips: [
      {
        id: 'nsp',
        label: 'NSP Aadhaar Error 904',
        mobileLabel: 'NSP Error 904',
        query: 'NSP mein face authentication error 904 aa raha hai. Kya karun?',
        mobileQuery: 'NSP face authentication error 904',
      },
      {
        id: 'dl',
        label: 'Driving licence renewal',
        mobileLabel: 'DL renewal',
        query: 'Driving licence renewal process online kya hai?',
        mobileQuery: 'Driving licence renewal process',
      },
      {
        id: 'pm-kisan',
        label: 'PM-KISAN e-KYC issue',
        mobileLabel: 'PM-KISAN e-KYC',
        query: 'PM-KISAN e-KYC problem aa raha hai, kahan check karun?',
        mobileQuery: 'PM-KISAN e-KYC problem',
      },
      {
        id: 'scholarship-payment',
        label: 'Scholarship payment pending',
        mobileLabel: 'Payment pending',
        query: 'My scholarship application is verified but payment is still pending.',
        mobileQuery: 'Scholarship payment pending',
      },
    ],
  },
  guidancePreview: {
    eyebrow: 'Guidance Preview',
    headingDesktop: 'Structured, source-backed guidance—not guesswork',
    headingMobile: 'Clear, source-backed guidance',
    disclaimerDesktop: 'DEMO MODE — NOT LIVE · Illustrative example only.',
    disclaimerMobile: 'DEMO MODE — NOT LIVE (sample)',
    userQuestionLabel: 'Citizen Question',
    detectedBadge: 'Sample Query · Hinglish',
    understandingHeading: 'Understanding the problem',
    officialSaysHeading: 'What the official source says',
    importantWarningPrefix: 'Important warning:',
    recommendedStepsHeading: 'Recommended next steps',
    recommendedStepsMobileHeading: 'Recommended steps',
    previewBadge: 'PREVIEW',
    viewOfficialSource: 'Open preview in Workspace',
    openPreview: 'Open preview',
    sourcePrefix: 'Source',
    sampleQuestion: '“NSP mein face authentication error 904 aa raha hai. Kya karun?”',
    sampleUnderstanding:
      'Error 904 during National Scholarship Portal (NSP) OTR face authentication usually happens when AadhaarFaceRD is outdated or Aadhaar biometrics are locked.',
    sampleOfficialSays:
      'NSP OTR guidelines advise using the latest AadhaarFaceRD app from Google Play Store and checking biometric unlock on myAadhaar before retrying.',
    sampleWarning:
      'Never install third-party APK files for AadhaarFaceRD. Always check lock status only on official UIDAI portals.',
    steps: [
      {
        number: 1,
        title: 'Update the AadhaarFaceRD application',
        description:
          'Install the latest UIDAI AadhaarFaceRD app alongside the NSP OTR app before trying again.',
      },
      {
        number: 2,
        title: 'Check Aadhaar biometric lock status',
        description:
          'Sign in to myAadhaar and temporarily unlock biometrics if locked, then retry face authentication.',
      },
      {
        number: 3,
        title: 'Raise a ticket on the official NSP grievance page',
        description:
          'If Error 904 continues, submit a grievance with your NSP OTR reference on scholarships.gov.in.',
      },
    ],
    sourceCard: {
      eyebrow: 'Official Source Reference',
      title: 'NSP One Time Registration (OTR) & Grievance Portal',
      domain: 'scholarships.gov.in',
      updateNote: 'Sample preview reference (not live)',
    },
  },
  serviceDiscovery: {
    eyebrow: 'Service Discovery',
    heading: 'What do you need help with?',
    subcopyDesktop:
      'Choose a common public-service area to see simple examples and check official sources.',
    subcopyMobile: 'Pick a service area to get started.',
    exploreCta: 'Explore Service',
    items: [
      {
        id: 'aadhaar',
        icon: 'fingerprint',
        title: 'Aadhaar Services',
        shortLabel: 'Aadhaar',
        description:
          'Help for Aadhaar authentication errors, biometric lock/unlock steps, and official UIDAI update tracking.',
        bullets: ['Aadhaar authentication', 'Biometric lock/unlock', 'Update status checks'],
        mobileSummary: 'Authentication, biometrics, updates',
        query: 'Aadhaar authentication or biometric lock issue',
        exampleQuestions: [
          'Mera Aadhaar biometric lock on hai, myAadhaar par unlock kaise karun?',
          'Aadhaar OTP registered mobile number par nahi aa raha hai, kya karun?',
          'How do I check my Aadhaar demographic update status on UIDAI?',
        ],
      },
      {
        id: 'pan',
        icon: 'badge',
        title: 'PAN Card Services',
        shortLabel: 'PAN Card',
        description:
          'Help for PAN name or date-of-birth corrections, PAN-Aadhaar linking, and NSDL/UTIITSL status routes.',
        bullets: ['PAN correction', 'PAN-Aadhaar linking', 'Application status checks'],
        mobileSummary: 'Correction, linking & status',
        query: 'PAN card correction and status guidance',
        exampleQuestions: [
          'PAN card mein naam aur date of birth correction online kaise karein?',
          'How can I check my PAN-Aadhaar linking status on the Income Tax portal?',
          'My PAN application status is stuck at verification stage for two weeks.',
        ],
      },
      {
        id: 'scholarship',
        icon: 'school',
        title: 'Scholarship Services',
        shortLabel: 'Scholarships',
        description:
          'Help for National Scholarship Portal (NSP) OTR registration, Error 904 face auth issues, and tracking.',
        bullets: ['NSP OTR registration', 'AadhaarFaceRD Error 904', 'Application status'],
        mobileSummary: 'NSP OTR, Error 904, tracking',
        query: 'NSP mein face authentication error 904 aa raha hai. Kya karun?',
        exampleQuestions: [
          'NSP mein face authentication error 904 aa raha hai. Kya karun?',
          'NSP OTR registration ke liye kaunse steps aur documents chahiye?',
          'My scholarship application is verified by institute but payment is still pending.',
        ],
      },
      {
        id: 'exams',
        icon: 'assignment',
        title: 'Government Exams',
        shortLabel: 'Govt Exams',
        description:
          'Help for SSC/UPSC OTR registrations, photo/signature upload rules, and official exam helpdesks.',
        bullets: ['OTR registration issues', 'Document upload rules', 'Admit card helpdesks'],
        mobileSummary: 'Registrations & uploads',
        query: 'Government exam registration and document instructions',
        exampleQuestions: [
          'SSC OTR registration mein Aadhaar details mismatch aa raha hai, kaise theek karun?',
          'What are the photo and signature upload rules for UPSC/SSC exam forms?',
          'Exam portal par application fee deduct ho gayi par status pending dikha raha hai.',
        ],
      },
      {
        id: 'farmer',
        icon: 'agriculture',
        title: 'Farmer Schemes',
        shortLabel: 'Farmer Schemes',
        description:
          'Help for PM-KISAN e-KYC, land seeding verification, bank Aadhaar seeding, and farmer helpdesks.',
        bullets: ['PM-KISAN e-KYC', 'Land seeding checks', 'Installment status'],
        mobileSummary: 'PM-KISAN e-KYC & status',
        query: 'PM-KISAN e-KYC and farmer scheme helpdesk',
        exampleQuestions: [
          'PM-KISAN e-KYC problem aa raha hai, kahan check karun?',
          'PM-KISAN beneficiary status mein land seeding NO dikha raha hai, kya karun?',
          'How do I check PM-KISAN installment payment status on the official portal?',
        ],
      },
      {
        id: 'payments',
        icon: 'account_balance_wallet',
        title: 'Payments & Benefits',
        shortLabel: 'Payments & DBT',
        description:
          'Help for delayed DBT bank transfers, PFMS payment checks, pension tracking, and grievance portals.',
        bullets: ['PFMS DBT checks', 'Pension tracking', 'Grievance routes'],
        mobileSummary: 'DBT, PFMS & pensions',
        query: 'Delayed DBT payment and pension grievance route',
        exampleQuestions: [
          'Mera DBT scholarship ya scheme payment bank account mein nahi aaya, PFMS par kaise check karun?',
          'How do I check NPCI Aadhaar bank seeding status for DBT benefits?',
          'Old-age pension verification pending hai, official grievance kahan darj karein?',
        ],
      },
    ],
  },
  howItWorks: {
    eyebrow: 'How It Works',
    heading: 'From confusion to clear official evidence in three simple steps.',
    stepPrefix: 'STEP',
    steps: [
      {
        stepNumber: 'STEP 01',
        icon: 'chat_bubble_outline',
        title: 'Describe Your Problem',
        description:
          'Type your portal question in plain language—no technical terms or form numbers needed.',
        mobileDescription: 'Type your problem simply without technical jargon.',
      },
      {
        stepNumber: 'STEP 02',
        icon: 'fact_check',
        title: 'We Check Official .gov.in Sources',
        description:
          'Scrapingdog searches approved government portals and extracts readable official webpage evidence safely.',
        mobileDescription:
          'Official .gov.in portals are searched and webpage text is extracted.',
      },
      {
        stepNumber: 'STEP 03',
        icon: 'checklist',
        title: 'View Evidence & Official Links',
        description:
          'See extracted official webpage instructions, separate search snippets, warnings, and direct .gov.in links.',
        mobileDescription: 'Review extracted official text, warnings, and links.',
      },
    ],
  },
  portalHealth: {
    eyebrow: 'Portal Health Monitor',
    heading: 'Government Portal Health Monitor',
    subcopy: 'Check whether the four selected official portals respond online.',
    lastRefreshedLabel: 'Last refreshed',
    checkingPortals: 'Checking portals...',
    notCheckedYet: 'Not checked yet',
    refreshBtn: 'Refresh',
    checkingBtn: 'Checking...',
    retryBtn: 'Retry',
    lastCheckedLabel: 'Last checked',
    checkedPrefix: 'Checked',
    accessibilityLabel: 'Accessibility note:',
    accessibilityNoteDesktop:
      'This monitor checks basic homepage HTTP reachability only—a reachable homepage does not guarantee every login, e-KYC, or payment page is working.',
    accessibilityNoteMobile:
      'Checks basic website reachability only—individual login or payment pages may still vary.',
    defaultDetail: 'Not checked yet',
    fallbackError: 'Unable to fetch portal reachability status.',
    statusLabels: {
      Reachable: 'Reachable',
      'Unable to Verify': 'Unable to Verify',
      Unreachable: 'Unreachable',
      'Not Checked': 'Not Checked',
    },
    portalNames: {
      uidai: 'UIDAI (Aadhaar)',
      incometax: 'Income Tax Portal',
      nsp: 'National Scholarship Portal (NSP)',
      umang: 'UMANG',
    },
  },
  disruptionFeed: {
    eyebrow: 'Service Updates Preview',
    heading: 'Stay informed about public-service updates.',
    subcopy:
      'Sample layout showing how reported portal issues and official announcements are organized.',
    viewAllBtn: 'Reset Filters',
    notConnectedTitle: 'Live news feed not connected yet',
    notConnectedDetail:
      'Live incident headlines and dates are not fetched automatically on the homepage feed yet.',
    sampleBannerContinuation:
      'Below are clearly labelled illustrative sample cards showing how updates look.',
    searchPlaceholder: 'Filter sample updates by portal or keyword...',
    searchAriaLabel: 'Filter service disruption updates',
    sourceFilterLabel: 'Source Type:',
    sourceFilterAriaLabel: 'Source type filter',
    categoryAriaLabel: 'Update categories',
    resetFiltersBtn: 'Reset filters',
    noteText:
      'Note: Cards above are illustrative samples only. Live evidence is fetched when you submit a query in Search or Rescue Workspace.',
    emptyAnnouncementsHeading: 'No live government announcements connected yet',
    emptyDefaultHeading: 'No matching sample entries found',
    emptyBody:
      'Live announcements and official notices are not populated on this homepage preview yet. Submit a question above to search official websites directly.',
    sampleBadgePrefix: 'SAMPLE',
    portalLabel: 'Portal',
    sourceLabel: 'Source',
    openInWorkspace: 'Search Live in Workspace',
    originalSource: 'Official Website',
    tabs: [
      { id: 'all', label: 'All' },
      { id: 'scholarship', label: 'Scholarships' },
      { id: 'payments', label: 'Payments' },
      { id: 'access', label: 'Portal Access' },
      { id: 'farmer', label: 'Farmer Schemes' },
      { id: 'announcements', label: 'Announcements' },
    ],
    sourceTypes: [
      { id: 'all', label: 'All Sources' },
      { id: 'official_notice', label: 'Official Notice' },
      { id: 'news_report', label: 'News Report' },
      { id: 'other_public_source', label: 'Other Public Source' },
    ],
    samples: [
      {
        id: 'sample-scholarship',
        category: 'scholarship',
        sourceType: 'official_notice',
        sourceTypeLabel: 'Official Notice',
        headline: 'Example: NSP OTR AadhaarFaceRD Error 904 guidance',
        summary:
          'Illustrative example showing how official NSP app update and Aadhaar biometric unlock instructions appear.',
        portal: 'National Scholarship Portal (NSP)',
        sourceName: 'scholarships.gov.in (Sample)',
        publicationDate: 'Sample · No live date',
        originalSourceUrl: 'https://scholarships.gov.in/',
        workspaceQuery: 'NSP mein face authentication error 904 aa raha hai. Kya karun?',
        isIllustrativeSample: true,
      },
      {
        id: 'sample-payments',
        category: 'payments',
        sourceType: 'news_report',
        sourceTypeLabel: 'News Report',
        headline: 'Example: DBT bank seeding & PFMS payment check',
        summary:
          'Illustrative example showing how PFMS payment status and NPCI bank seeding troubleshooting notes appear.',
        portal: 'PFMS / DBT Portal',
        sourceName: 'pfms.nic.in (Sample)',
        publicationDate: 'Sample · No live date',
        originalSourceUrl: 'https://pfms.nic.in/',
        workspaceQuery: 'Delayed DBT payment and bank seeding check',
        isIllustrativeSample: true,
      },
      {
        id: 'sample-access',
        category: 'access',
        sourceType: 'other_public_source',
        sourceTypeLabel: 'Other Public Source',
        headline: 'Example: Scheduled portal maintenance window',
        summary:
          'Illustrative example showing login timeout and scheduled maintenance guidance from public notices.',
        portal: 'Citizen Portal (india.gov.in)',
        sourceName: 'services.india.gov.in (Sample)',
        publicationDate: 'Sample · No live date',
        originalSourceUrl: 'https://services.india.gov.in/',
        workspaceQuery: 'Portal login timeout or scheduled maintenance window',
        isIllustrativeSample: true,
      },
      {
        id: 'sample-farmer',
        category: 'farmer',
        sourceType: 'official_notice',
        sourceTypeLabel: 'Official Notice',
        headline: 'Example: PM-KISAN e-KYC & land seeding check',
        summary:
          'Illustrative example showing how PM-KISAN OTP e-KYC and CSC biometric verification notices appear.',
        portal: 'PM-KISAN Portal',
        sourceName: 'pmkisan.gov.in (Sample)',
        publicationDate: 'Sample · No live date',
        originalSourceUrl: 'https://pmkisan.gov.in/',
        workspaceQuery: 'PM-KISAN e-KYC problem aa raha hai, kahan check karun?',
        isIllustrativeSample: true,
      },
    ],
  },
  nearbyServices: {
    eyebrow: 'Offline & Assisted Help (Planned)',
    heading: 'Need in-person help? Nearby citizen centers (coming soon)',
    subcopy:
      'Live location search for nearby Common Service Centres (CSC) and Aadhaar Seva Kendra is planned for a later phase.',
    plannedBadge: 'PLANNED FEATURE — LIVE LOCATION SEARCH NOT ACTIVE YET',
    locationInputLabel: 'PIN code or city (coming soon)',
    locationPlaceholder: 'Enter PIN code or city (live lookup planned in next phase)...',
    searchSoonBtn: 'Coming Soon',
    locationPendingNotice:
      'Live location and map search is not implemented in Phase 1. You can check official CSC / UIDAI locators directly or search your issue online above.',
    cards: [
      {
        id: 'csc',
        icon: 'storefront',
        title: 'Common Service Centre (CSC)',
        description:
          'Authorized Digital Seva centers help citizens with PM-KISAN e-KYC, form uploads, and printouts.',
        servicesNote: 'Includes: PM-KISAN e-KYC · Form Uploads · Certificates',
      },
      {
        id: 'aadhaar-kendra',
        icon: 'verified_user',
        title: 'Aadhaar Seva Kendra (UIDAI)',
        description:
          'Official centers for Aadhaar biometric updates, mobile number linking, and demographic corrections.',
        servicesNote: 'Includes: Mobile Linking · Biometric Update · Correction',
      },
      {
        id: 'jan-seva',
        icon: 'account_balance',
        title: 'District / Block Helpdesk',
        description:
          'Local e-District, Tehsil, or scholarship nodal counters for verifying state scheme documents.',
        servicesNote: 'Includes: Income/Caste Certificates · Scholarship Verification',
      },
    ],
  },
  exploreServices: {
    eyebrow: 'Explore Services',
    headingDesktop: 'Explore public services in one place.',
    headingMobile: 'Explore public services',
    relatedLabel: 'Related',
    exploreBtn: 'Check Official Info',
    categories: [
      {
        id: 'welfare',
        icon: 'volunteer_activism',
        title: 'Welfare & Benefits',
        mobileTitle: 'Welfare & Benefits',
        description:
          'Check official routes for welfare schemes, eligibility notices, ration cards, and housing portals.',
        relatedText: 'Ration Card · Ayushman Bharat · Social Welfare',
        query: 'Welfare schemes, ration card, and Ayushman Bharat guidance',
      },
      {
        id: 'payments',
        icon: 'payments',
        title: 'Payments & Pensions',
        mobileTitle: 'Payments & Pensions',
        description:
          'Check PFMS status routes for delayed DBT payments, EPFO claims, and pension verification.',
        relatedText: 'PFMS Status · EPFO · Old-Age & Widow Pension',
        query: 'Delayed DBT payment, EPFO, or pension verification steps',
      },
      {
        id: 'education',
        icon: 'menu_book',
        title: 'Education & Examinations',
        mobileTitle: 'Education & Exams',
        description:
          'Check scholarship OTR steps, exam admit card helpdesks, and DigiLocker verification pages.',
        relatedText: 'NSP Scholarship · SSC / UPSC · DigiLocker',
        query: 'NSP Scholarship OTR, exam admit card, or DigiLocker verification',
      },
      {
        id: 'agriculture',
        icon: 'eco',
        title: 'Agriculture & Farmer Schemes',
        mobileTitle: 'Farmer Schemes',
        description:
          'Check official instructions for PM-KISAN e-KYC, land record linking, and crop insurance.',
        relatedText: 'PM-KISAN · Fasal Bima Yojana · Soil Health Card',
        query: 'PM-KISAN e-KYC, land record linking, or Fasal Bima Yojana',
      },
    ],
  },
  about: {
    eyebrow: 'About PortalRescue AI',
    heading: 'Making public-service information easier to understand.',
    description:
      'PortalRescue AI helps everyday citizens find relevant official government webpages quickly without getting lost in confusing menus.',
    independenceLabel: 'Independence statement:',
    independenceStatement:
      'PortalRescue AI is an independent assistance platform and is not affiliated with or operated by any government department.',
    pillars: [
      {
        id: 'understandable',
        icon: 'record_voice_over',
        title: 'Simple & Multilingual',
        description:
          'Interface available in English, Hindi, Telugu, Assamese, Bengali, and Marathi so everyone feels welcome.',
      },
      {
        id: 'evidence-based',
        icon: 'link',
        title: 'Official Source First',
        description:
          'Shows only validated .gov.in and official domain results, keeping search snippets separate from full webpage text.',
      },
      {
        id: 'transparent',
        icon: 'visibility',
        title: 'Honest Limitations',
        description:
          'When pages are blocked or AI synthesis is disabled, we tell you clearly instead of guessing steps.',
      },
    ],
  },
  footer: {
    description:
      'An independent public-service assistance platform helping citizens find and understand official .gov.in information across six languages.',
    navHeading: 'Navigation',
    categoriesHeading: 'Supported Areas',
    safetyHeading: 'Privacy & Safety',
    categoryItems: [
      'Aadhaar & PAN Services',
      'Scholarship Services (NSP)',
      'Government Exams',
      'Farmer Schemes (PM-KISAN)',
      'Payments & Benefits (PFMS)',
    ],
    safetyItems: [
      'Never share Aadhaar, OTP, or passwords.',
      'Verify final steps on official .gov.in portals.',
    ],
    aboutContactLink: 'About & Independence Statement',
    disclaimer:
      'PortalRescue AI provides informational assistance using publicly available official websites. Always refer to the relevant government portal for final instructions.',
    copyright: '© 2026 PortalRescue AI',
  },
  workspace: {
    header: {
      home: 'Home',
      title: 'Rescue Workspace',
      previewStateLabel: 'Demo Preview:',
      languageLabel: 'Language',
      mobilePlanTab: 'Evidence & Plan',
      mobileChatTab: 'Ask / Chat',
      emptyBtn: 'Empty',
    },
    stateLabels: {
      preview: 'Preview',
      partial: 'Partial',
      unconfirmed: 'Unconfirmed',
      processing: 'Checking',
      error: 'Error',
    },
    banners: {
      demoNotice: 'DEMO MODE — NOT LIVE',
      demoDetail: '— Showing illustrative sample layout (not live official results).',
      evidenceOnlyNotice: 'LIVE EVIDENCE-ONLY MODE — AI DISABLED',
      evidenceOnlyDetail:
        '— Showing live Scrapingdog search results and extracted official webpage text only (no AI synthesis).',
      liveAiNotice: 'LIVE VERIFICATION',
      liveAiDetail:
        '— Grounded in retrieved official portal sources. Verify final actions on the official .gov.in portal.',
      processingNotice: 'CHECKING OFFICIAL PORTALS',
      processingDetail: '— Searching official government domains and extracting webpage content.',
      errorNotice: 'LIVE REQUEST ERROR',
      readyBadge: 'READY',
    },
    examples: {
      servicesLabel: 'Services:',
      hideExamples: 'Hide examples',
      examplePromptHint: 'Example questions — click to search live official sources',
      askQuestionBtn: 'Search this question',
      checkingBtn: 'Checking...',
    },
    conversation: {
      heading: 'Your Problem & Questions',
      detectedLanguageLabel: 'Input language',
      responseLanguageLabel: 'Result language',
      responseLangOptions: {
        hinglish: 'Hinglish',
        en: 'English',
        hi: 'हिंदी (Hindi)',
      },
      emptyHeading: 'No active question yet',
      emptySubcopy: 'Type your government portal question below to check live official sources.',
      processingMessage: 'Searching official portals and extracting webpage text...',
      inputLabel: 'Type your question or follow-up',
      placeholder: 'Type your question simply (e.g. NSP Error 904, PM-KISAN e-KYC)...',
      voiceBtnLabel: 'Voice (Soon)',
      voiceBtnAria: 'Voice input coming soon',
      voicePlannedNotice:
        'Voice input is planned for a future update. Please type your question below.',
      sendBtn: 'Search',
      emptyDraftNotice: 'Please type a question before searching.',
      safetyNote: 'Never share your Aadhaar number, OTP, or password.',
      originalQuestionLabel: 'Your Question',
      followupLabel: 'New Question',
      assistantLabel: 'PortalRescue AI',
      justNowLabel: 'Just now',
    },
    timeline: {
      heading: 'Live Search & Extraction Progress',
      mobileLiveStepsSuffix: 'verification steps',
      mobileDemoUnconnected: 'Demo preview (not live)',
      mobileDemoSummaryLines: [
        'Demo parser: Hinglish · NSP Face Auth Error 904',
        'Demo search: Sample official .gov.in reference',
        'Demo page: scholarships.gov.in (sample only)',
        'Status: Illustrative prototype preview',
      ],
    },
    resultCard: {
      eyebrowRescuePlan: 'Rescue Guidance',
      eyebrowEvidence: 'Official Evidence',
      yourQuestionMobileLabel: 'Your Question',
      emptyHeadingNoActive: 'No active problem selected',
      emptyHeadingCategorySelected: 'selected',
      emptySubcopyCategory:
        'Click any example question above to search live official sources, or type your own question below.',
      emptySubcopyDefault:
        'Type your government portal question in the input box for live official evidence, or load the demo preview.',
      loadSampleBtn: 'Load NSP Error 904 Demo Preview',
      processingText: 'Searching official .gov.in portals and extracting webpage content...',
      errorHelperLive:
        'Live search could not complete. Ensure the FastAPI backend is running and click Retry.',
      errorHelperPreview:
        'Simulated error preview state. Click Retry to run a live backend search.',
      retryBtn: 'Retry',
      insufficientEvidenceHeading: 'Insufficient live official evidence',
      rejectedUrlsNote: 'unapproved or non-official result(s) were filtered out.',
      previewDemoBtn: 'Preview NSP Error 904 Demo',
      recommendedStepsHeading: 'Sample Checklist Steps',
      completedSuffix: 'completed',
      portalPillPrefix: 'Portal',
      errorPillPrefix: 'Error',
      evidencePillPrefix: 'Evidence',
      extractedWebpageHeading: 'Extracted official webpage content',
      pagesExtractedSuffix: 'page(s) extracted',
      publishedUpdatedLabel: 'Published / Updated',
      headingsLabel: 'Headings',
      showFullContentBtn: 'Show full extracted content',
      showLessBtn: 'Show less',
      searchSnippetsHeading: 'Scrapingdog search snippets (snippets only)',
      snippetsOnlyHint: 'Short search snippets only—separate from full webpage content',
      officialResultsSuffix: 'official result(s)',
      unavailableExtractionsHeading: 'Unavailable or blocked webpage extractions',
      clarificationsHeading: 'Clarifications & Notes',
      requiredDetailsHeading: 'Required Details & Notes',
      importantWarningPrefix: 'Important warning:',
      officialSourcesHeading: 'Official sources & extraction status',
      sampleSourcesHeading: 'Sample source reference (not live)',
      openOfficialSourceBtn: 'Open official source',
      copyEvidenceBtn: 'Copy evidence',
      copyGuidanceBtn: 'Copy guidance',
      copiedBtn: 'Copied',
      askFollowUpBtn: 'Ask another question',
      extractionStatusLabels: {
        extracted: 'Extracted',
        snippet_only: 'Snippet only',
        blocked: 'Blocked',
        timed_out: 'Timed out',
        empty_content: 'Empty content',
        extraction_failed: 'Extraction failed',
      },
      verificationLabels: {
        SUPPORTED: 'SUPPORTED',
        'PARTIALLY CONFIRMED': 'PARTIALLY CONFIRMED',
        'NOT CONFIRMED': 'NOT CONFIRMED',
        PREVIEW: 'DEMO PREVIEW',
        'CHECKING SOURCES': 'CHECKING SOURCES',
        'VERIFICATION ERROR': 'ERROR',
        'OFFICIAL EVIDENCE': 'OFFICIAL EVIDENCE',
        'SNIPPETS ONLY': 'SNIPPETS ONLY',
        'INSUFFICIENT EVIDENCE': 'INSUFFICIENT EVIDENCE',
      },
    },
    initialSampleMessages: {
      userText: 'NSP mein face authentication error 904 aa raha hai. Kya karun?',
      assistantText:
        'This is an illustrative demo preview for NSP Error 904. Type a real question below to run live official source search.',
      timestamp: 'Demo',
    },
    states: {
      preview: {
        label: 'Preview',
        badgeText: 'DEMO PREVIEW',
        badgeIcon: 'visibility',
        badgeClasses: 'bg-primary-container text-on-primary-container',
        title: 'Sample guidance preview (NSP Error 904)',
        explanationHeading: 'Demo Explanation (Not Live)',
        explanation:
          'This is a DEMO MODE example. On National Scholarship Portal (NSP) OTR face authentication, Error 904 usually appears when AadhaarFaceRD is outdated or Aadhaar biometrics are locked.',
        timelineTimestamp: 'DEMO MODE · Not live',
        timelineSteps: [
          {
            id: 't1',
            title: '1. Understanding user query',
            detail: 'Demo parser · NSP Face Auth Error 904',
            status: 'done',
          },
          {
            id: 't2',
            title: '2. Planning search queries',
            detail: '"NSP OTR face authentication error 904" (demo)',
            isMonoDetail: true,
            status: 'done',
          },
          {
            id: 't3',
            title: '3. Searching with Scrapingdog',
            detail: 'Skipped in DEMO MODE (not live)',
            status: 'pending',
          },
          {
            id: 't4',
            title: '4. Fetching official webpages',
            detail: 'Illustrative sample only · scholarships.gov.in',
            isMonoDetail: true,
            status: 'pending',
          },
          {
            id: 't5',
            title: '5. Checking relevance & dates',
            detail: 'Demo mode does not fetch live dates',
            status: 'pending',
          },
          {
            id: 't6',
            title: '6. Preparing result',
            detail: 'Loaded 3 illustrative sample steps (Preview)',
            status: 'done',
          },
        ],
        checklist: [
          {
            id: 'step-1',
            title: 'Update the AadhaarFaceRD application',
            description: 'Update the official UIDAI AadhaarFaceRD app from Google Play Store.',
            mobileText: 'Update AadhaarFaceRD from Google Play Store.',
          },
          {
            id: 'step-2',
            title: 'Check Aadhaar biometric lock/unlock status',
            description:
              'Log in to myAadhaar, unlock biometrics if locked, and retry after 10 minutes.',
            mobileText: 'Unlock biometrics on myAadhaar and retry.',
          },
          {
            id: 'step-3',
            title: 'Contact the official NSP grievance page',
            description:
              'If the error persists, submit a ticket with your OTR reference on scholarships.gov.in.',
            mobileText: 'Raise a ticket on the official NSP grievance portal.',
          },
        ],
        requiredDetails:
          'Illustrative sample details: NSP OTR Reference Number, registered mobile number, and latest AadhaarFaceRD app.',
        warningText:
          'DEMO MODE — NOT LIVE: Never share your Aadhaar number, OTP, or password with any agent or unofficial website.',
        sources: [
          {
            title: 'NSP OTR & Face Authentication FAQ',
            domain: 'scholarships.gov.in',
            url: 'https://scholarships.gov.in',
            meta: 'scholarships.gov.in · Illustrative sample reference (not live)',
            mobileMeta: 'scholarships.gov.in · Demo sample',
          },
        ],
      },
      partial: {
        label: 'Partial',
        badgeText: 'PARTIALLY CONFIRMED',
        badgeIcon: 'info',
        badgeClasses: 'bg-warning-container text-on-warning-container',
        title: 'Partial official evidence preview',
        explanationHeading: 'Demo Explanation (Partial Preview)',
        explanation:
          'Illustrative partial state: general AadhaarFaceRD update guidance was found, while state-specific deadline details could not be extracted.',
        timelineTimestamp: 'Illustrative sample · Not live',
        timelineSteps: [
          {
            id: 't1',
            title: '1. Understanding user query',
            detail: 'NSP Face Auth Error 904 (sample)',
            status: 'done',
          },
          {
            id: 't2',
            title: '2. Planning search queries',
            detail: '"NSP OTR face authentication error 904"',
            isMonoDetail: true,
            status: 'done',
          },
          {
            id: 't3',
            title: '3. Searching with Scrapingdog',
            detail: 'Sample official results matched',
            status: 'done',
          },
          {
            id: 't4',
            title: '4. Fetching official webpages',
            detail: 'Snippet only · Full page unavailable (sample)',
            isMonoDetail: true,
            status: 'active',
          },
          {
            id: 't5',
            title: '5. Checking relevance & dates',
            detail: 'Missing state deadline date',
            status: 'active',
          },
          {
            id: 't6',
            title: '6. Preparing result',
            detail: 'Partial evidence shown (sample)',
            status: 'done',
          },
        ],
        checklist: [],
        requiredDetails:
          'Check state-specific scholarship portal notices directly alongside scholarships.gov.in.',
        warningText:
          'Partial preview: verify missing deadline details directly on official .gov.in portals.',
        sources: [
          {
            title: 'NSP OTR & Face Authentication FAQ',
            domain: 'scholarships.gov.in',
            url: 'https://scholarships.gov.in',
            meta: 'scholarships.gov.in · Illustrative partial sample',
            mobileMeta: 'scholarships.gov.in · Partial sample',
          },
        ],
      },
      unconfirmed: {
        label: 'Unconfirmed',
        badgeText: 'NOT CONFIRMED',
        badgeIcon: 'error',
        badgeClasses: 'bg-error-container text-on-error-container',
        title: 'Sources could not confirm this issue',
        explanationHeading: 'Verification Notice (Preview)',
        explanation:
          'When official sources cannot confirm an answer or pages are blocked, PortalRescue AI withholds guesses and points you to the official .gov.in portal.',
        timelineTimestamp: 'Illustrative sample · Not live',
        timelineSteps: [
          {
            id: 't1',
            title: '1. Understanding user query',
            detail: 'Query parsed (preview)',
            status: 'done',
          },
          {
            id: 't2',
            title: '2. Planning search queries',
            detail: 'Official domain query planned',
            status: 'done',
          },
          {
            id: 't3',
            title: '3. Searching with Scrapingdog',
            detail: 'No official confirmation (preview)',
            status: 'error',
          },
          {
            id: 't4',
            title: '4. Fetching official webpages',
            detail: 'Official page unavailable (preview)',
            status: 'error',
          },
          {
            id: 't5',
            title: '5. Checking relevance & dates',
            detail: 'Unable to confirm guidance',
            status: 'error',
          },
          {
            id: 't6',
            title: '6. Preparing result',
            detail: 'Withheld unverified steps',
            status: 'pending',
          },
        ],
        checklist: [],
        requiredDetails:
          'Visit the official .gov.in portal directly or contact the official department helpdesk.',
        warningText:
          'PortalRescue AI never fabricates steps when official sources cannot confirm the answer.',
        sources: [
          {
            title: 'NSP Official Portal',
            domain: 'scholarships.gov.in',
            url: 'https://scholarships.gov.in',
            meta: 'scholarships.gov.in · Official portal link',
            mobileMeta: 'scholarships.gov.in',
          },
        ],
      },
      processing: {
        label: 'Checking',
        badgeText: 'CHECKING SOURCES',
        badgeIcon: 'hourglass_top',
        badgeClasses: 'bg-secondary text-on-secondary',
        title: 'Searching & extracting official webpages...',
        explanationHeading: 'In Progress',
        explanation:
          'Searching approved .gov.in portals via Scrapingdog and extracting readable official webpage text.',
        timelineTimestamp: 'Checking in progress...',
        timelineSteps: [
          {
            id: 't1',
            title: '1. Understanding user query',
            detail: 'Detecting portal and error code',
            status: 'done',
          },
          {
            id: 't2',
            title: '2. Planning search queries',
            detail: 'Restricting search to official domains',
            isMonoDetail: true,
            status: 'done',
          },
          {
            id: 't3',
            title: '3. Searching with Scrapingdog',
            detail: 'Retrieving official .gov.in results...',
            status: 'active',
          },
          {
            id: 't4',
            title: '4. Fetching official webpages',
            detail: 'Waiting for page extraction...',
            status: 'pending',
          },
          {
            id: 't5',
            title: '5. Checking relevance & dates',
            detail: 'Queued',
            status: 'pending',
          },
          {
            id: 't6',
            title: '6. Preparing result',
            detail: 'Waiting for evidence bundle',
            status: 'pending',
          },
        ],
        checklist: [],
        requiredDetails: 'Checking official source details...',
        warningText: 'Never share your Aadhaar number, OTP, or password.',
        sources: [],
      },
      error: {
        label: 'Error',
        badgeText: 'ERROR',
        badgeIcon: 'cloud_off',
        badgeClasses: 'bg-error-container text-on-error-container',
        title: 'Unable to complete live official search',
        explanationHeading: 'Connection / Service Error',
        explanation:
          'The backend search service failed or timed out. Please retry in a moment or visit the official .gov.in website directly.',
        timelineTimestamp: 'Service unavailable',
        timelineSteps: [
          {
            id: 't1',
            title: '1. Understanding user query',
            detail: 'Query parsed locally',
            status: 'done',
          },
          {
            id: 't2',
            title: '2. Planning search queries',
            detail: 'Official query ready',
            status: 'done',
          },
          {
            id: 't3',
            title: '3. Searching with Scrapingdog',
            detail: 'Request failed or timed out',
            status: 'error',
          },
          {
            id: 't4',
            title: '4. Fetching official webpages',
            detail: 'Skipped due to upstream error',
            status: 'pending',
          },
          {
            id: 't5',
            title: '5. Checking relevance & dates',
            detail: 'Not completed',
            status: 'pending',
          },
          {
            id: 't6',
            title: '6. Preparing result',
            detail: 'Unable to prepare evidence',
            status: 'pending',
          },
        ],
        checklist: [],
        requiredDetails:
          'No requirements could be loaded while the backend service is unavailable.',
        warningText:
          'Never trust unofficial mirror websites when an official portal fails to respond.',
        sources: [],
      },
    },
  },
  errors: {
    backendUnreachable:
      'Unable to connect to the PortalRescue AI backend. Please ensure the FastAPI server is running.',
    unexpectedError: 'An unexpected error occurred while contacting the backend.',
    portalHealthUnreachable:
      'Unable to reach the Portal Health backend. Please ensure the FastAPI server is running.',
    backendStatusPrefix: 'Backend request failed with status',
    portalHealthStatusPrefix: 'Portal health check failed with status',
  },
  languageLabels: {
    en: 'English',
    hi: 'हिंदी (Hindi)',
    hinglish: 'Hinglish',
    te: 'తెలుగు (Telugu)',
    as: 'অসমীয়া (Assamese)',
    bn: 'বাংলা (Bengali)',
    mr: 'मराठी (Marathi)',
  },
  voice: {
    micStartBtn: 'Speak',
    micStartAria: 'Start voice input with microphone',
    micStopBtn: 'Stop Listening',
    micCancelBtn: 'Cancel',
    micRetryBtn: 'Record Again',
    submitVoiceBtn: 'Submit Question',
    useTypedBtn: 'Use Typed Input',
    transcriptLabel: 'Recognized transcript (you can edit before submitting)',
    transcriptPlaceholder: 'Spoken words will appear here so you can review or edit them...',
    listeningBanner: 'Listening... speak your government portal question clearly.',
    privacyDisclosure:
      'Privacy notice: Depending on your browser, speech recognition may use a remote browser speech service unless on-device recognition is available. PortalRescue AI never saves audio recordings or uploads audio to our backend.',
    modeLocalBadge: 'On-device browser recognition available',
    modeRemoteBadge: 'Browser speech service (may use remote recognition)',
    states: {
      ready: 'Ready',
      listening: 'Listening',
      processing_speech: 'Processing speech',
      transcript_ready: 'Transcript ready',
      submitting: 'Submitting',
      speaking: 'Speaking',
      paused: 'Paused',
      completed: 'Completed',
      idle: 'Ready to play',
      error: 'Error',
    },
    errors: {
      not_supported:
        'Browser speech recognition is not supported in this browser. Please type your question instead.',
      permission_denied:
        'Microphone permission was denied or blocked. Allow microphone access in browser settings or type your question.',
      language_not_supported:
        'This browser cannot recognize the currently selected language. Please type your question instead.',
      no_speech:
        'No speech was detected. Please try speaking closer to the microphone or type your question.',
      network:
        'A speech recognition network or service error occurred. Check your connection or use typed input.',
      audio_capture:
        'No working microphone was detected. Connect a microphone or type your question.',
      aborted:
        'Speech recognition stopped before finishing. Try again or type your question.',
      synthesis_unsupported:
        'Voice playback (SpeechSynthesis) is not supported in this browser. The written evidence remains visible below.',
      voice_unavailable:
        'No suitable system voice for this language is installed on your device, so audio playback was skipped. Please read the written response below.',
      playback_interrupted:
        'Audio playback was interrupted or stopped unexpectedly. You can replay or read the written text below.',
      unknown:
        'Voice processing encountered an unexpected error. Please use typed input.',
    },
    output: {
      heading: 'Voice Response Player',
      listenBtn: 'Listen',
      playBtn: 'Play',
      pauseBtn: 'Pause',
      resumeBtn: 'Resume',
      stopBtn: 'Stop',
      replayBtn: 'Replay',
      showTranscriptBtn: 'Show spoken transcript',
      hideTranscriptBtn: 'Hide spoken transcript',
      spokenTextLabel: 'Spoken summary (grounded in retrieved response)',
      matchedVoiceLabel: 'System voice',
      modeVoiceNotice:
        'Voice question submitted: reading the retrieved solution summary aloud using your browser’s speech synthesis.',
      modeTypedNotice:
        'Listen to the solution summary aloud in your selected language using your browser’s speech synthesis.',
      problemPrefix: 'Identified issue',
      solutionPrefix: 'Available solution and next steps',
      warningsPrefix: 'Important warnings and precautions',
      evidenceSufficientLabel: 'Available official evidence is sufficient.',
      evidencePartialLabel: 'Available official evidence is partial (search snippets only).',
      evidenceInsufficientLabel: 'Available official evidence is insufficient.',
    },
  },
};
