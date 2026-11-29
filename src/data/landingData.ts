import type {
  AboutPillarItem,
  DisruptionCategory,
  DisruptionItem,
  DisruptionSourceType,
  ExampleQueryChip,
  ExploreCategoryItem,
  HowItWorksStep,
  ServiceDiscoveryItem,
  SiteLanguage,
} from '../types/portal';

/**
 * Bilingual UI copy for Landing Page.
 * English strings match the Stitch reference exports verbatim; Hindi strings
 * match the Stitch `setSiteLanguage('hi')` toggle and extend naturally for navigation/CTAs.
 */
export const LANDING_COPY: Record<
  SiteLanguage,
  {
    nav: {
      home: string;
      services: string;
      howItWorks: string;
      portalHealth: string;
      about: string;
      getHelp: string;
    };
    hero: {
      badgeDesktop: string;
      badgeMobile: string;
      heading: string;
      subcopy: string;
      placeholder: string;
      safetyNote: string;
      submitBtn: string;
      submittingBtn: string;
      tryAsking: string;
      emptyWarning: string;
      voicePlannedNotice: string;
    };
  }
> = {
  en: {
    nav: {
      home: 'Home',
      services: 'Services',
      howItWorks: 'How It Works',
      portalHealth: 'Portal Health',
      about: 'About',
      getHelp: 'Get Help',
    },
    hero: {
      badgeDesktop: 'Supports Hindi, Hinglish & English',
      badgeMobile: 'Hindi, Hinglish & English',
      heading: 'Government portals confusing you? Let’s make things easier.',
      subcopy:
        'Describe your problem in your own language. PortalRescue AI finds relevant official information and guides you towards the right next step.',
      placeholder:
        'Describe your problem... e.g. NSP face authentication error 904 aa raha hai.',
      safetyNote: 'Never share your Aadhaar number, OTP or password.',
      submitBtn: 'Find a Solution',
      submittingBtn: 'Checking...',
      tryAsking: 'Try asking:',
      emptyWarning:
        'Please describe your portal problem or pick an example query below before searching.',
      voicePlannedNotice:
        'Voice input is planned for a future update. Please type your problem in Hindi, Hinglish, or English.',
    },
  },
  hi: {
    nav: {
      home: 'होम',
      services: 'सेवाएं',
      howItWorks: 'यह कैसे काम करता है',
      portalHealth: 'पोर्टल स्थिति',
      about: 'परिचय',
      getHelp: 'मदद पाएं',
    },
    hero: {
      badgeDesktop: 'हिंदी, हिंग्लिश और अंग्रेज़ी में सहायता',
      badgeMobile: 'हिंदी, हिंग्लिश और अंग्रेज़ी',
      heading: 'सरकारी पोर्टल समझ नहीं आ रहे? आइए इसे आसान बनाते हैं।',
      subcopy:
        'अपनी समस्या अपनी भाषा में लिखें। PortalRescue AI आधिकारिक जानकारी खोजकर आपको सही अगला कदम बताता है।',
      placeholder:
        'अपनी समस्या लिखें... जैसे: NSP face authentication error 904 आ रहा है।',
      safetyNote: 'अपना आधार नंबर, OTP या पासवर्ड कभी साझा न करें।',
      submitBtn: 'समाधान खोजें',
      submittingBtn: 'खोज रहे हैं...',
      tryAsking: 'उदाहरण पूछें:',
      emptyWarning: 'कृपया आगे बढ़ने से पहले अपनी समस्या लिखें या नीचे दिया उदाहरण चुनें।',
      voicePlannedNotice:
        'वॉइस इनपुट जल्द उपलब्ध होगा। कृपया अपनी समस्या हिंदी, हिंग्लिश या अंग्रेज़ी में लिखें।',
    },
  },
};

export const HERO_EXAMPLE_CHIPS: ExampleQueryChip[] = [
  {
    id: 'nsp',
    label: 'NSP Aadhaar authentication error',
    mobileLabel: 'NSP Aadhaar error',
    query: 'NSP mein face authentication error 904 aa raha hai. Kya karun?',
    mobileQuery: 'NSP Aadhaar authentication error 904',
  },
  {
    id: 'dl',
    label: 'Driving licence renewal process',
    mobileLabel: 'DL renewal',
    query: 'Driving licence renewal process online kya hai?',
    mobileQuery: 'Driving licence renewal process',
  },
  {
    id: 'pm-kisan',
    label: 'PM-KISAN e-KYC problem',
    mobileLabel: 'PM-KISAN e-KYC',
    query: 'PM-KISAN e-KYC problem aa raha hai, kahan check karun?',
    mobileQuery: 'PM-KISAN e-KYC problem',
  },
  {
    id: 'scholarship-payment',
    label: 'Scholarship application issue',
    mobileLabel: 'Scholarship issue',
    query: 'My scholarship application is verified but payment is still pending.',
    mobileQuery: 'Scholarship application verified but payment pending',
  },
];

/**
 * Illustrative sample shown in Section 3 (Guidance Preview).
 * Clearly marked as an illustrative example, not live verified output.
 */
export const GUIDANCE_PREVIEW_SAMPLE = {
  isIllustrativeSample: true as const,
  eyebrow: 'Guidance Preview',
  headingDesktop: 'Structured, source-backed guidance—not guesswork',
  headingMobile: 'Structured, source-backed guidance',
  disclaimerDesktop: 'DEMO MODE — NOT LIVE · Illustrative example only.',
  disclaimerMobile: 'DEMO MODE — NOT LIVE (sample)',
  detectedBadge: 'Detected: Hinglish',
  question: '“NSP mein face authentication error 904 aa raha hai. Kya karun?”',
  understanding:
    'Error 904 during National Scholarship Portal (NSP) OTR face authentication typically occurs when the AadhaarFaceRD service is outdated or Aadhaar biometrics are locked.',
  officialSays:
    'NSP OTR guidelines advise using the latest AadhaarFaceRD app from Google Play Store and ensuring biometric lock is disabled in myAadhaar before capturing face auth.',
  warning:
    'Never use third-party APKs for AadhaarFaceRD. Always verify lock status only on official UIDAI portals.',
  steps: [
    {
      number: 1,
      title: 'Update the AadhaarFaceRD application',
      description:
        'Install the latest version of AadhaarFaceRD (by UIDAI) alongside the NSP OTR app before retrying.',
    },
    {
      number: 2,
      title: 'Check Aadhaar biometric lock/unlock status',
      description:
        'Sign in to myAadhaar and temporarily unlock biometrics if locked, then retry NSP face authentication.',
    },
    {
      number: 3,
      title: 'Follow the instructions on the official NSP grievance page',
      description:
        'If error 904 persists after unlocking biometrics, log a ticket with your OTR reference on NSP.',
    },
  ],
  sourceCard: {
    eyebrow: 'Official Source Reference',
    title: 'NSP One Time Registration (OTR) & Grievance Portal',
    domain: 'scholarships.gov.in',
    updateNote: 'Available update date: Illustrative sample',
  },
};

export const SERVICE_DISCOVERY_ITEMS: ServiceDiscoveryItem[] = [
  {
    id: 'aadhaar',
    icon: 'fingerprint',
    title: 'Aadhaar Services',
    shortLabel: 'Aadhaar',
    description:
      'Guidance for Aadhaar authentication failures, biometric lock/unlock steps, and official UIDAI update routes.',
    bullets: ['Aadhaar authentication', 'Biometric issues', 'Aadhaar updates'],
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
      'Guidance for PAN name/DOB corrections, PAN-Aadhaar linking checks, and official NSDL/UTIITSL status routes.',
    bullets: ['PAN correction', 'Application guidance', 'Status-related help routes'],
    mobileSummary: 'Correction, status & guidance',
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
      'Guidance for National Scholarship Portal (NSP) OTR registration, face authentication errors, and application tracking.',
    bullets: ['NSP registration & OTR problems', 'Face authentication', 'Application instructions'],
    mobileSummary: 'NSP OTR, face auth, applications',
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
    shortLabel: 'Government Exams',
    description:
      'Guidance for exam portal OTR registrations, photo/signature upload errors, and admit card helpdesk routes.',
    bullets: ['Registration problems', 'Document instructions', 'Application guidance'],
    mobileSummary: 'Registrations & documents',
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
      'Guidance for PM-KISAN e-KYC, Aadhaar bank seeding, land record verification, and farmer helpdesks.',
    bullets: ['PM-KISAN e-KYC', 'Public helpdesk routes', 'Scheme instructions'],
    mobileSummary: 'PM-KISAN e-KYC & helpdesk',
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
    shortLabel: 'Payments & Benefits',
    description:
      'Guidance for delayed Direct Benefit Transfers (DBT), PFMS status checks, pension steps, and grievance portals.',
    bullets: ['Payment guidance', 'Pension instructions', 'Relevant grievance routes'],
    mobileSummary: 'DBT payments, pensions, grievances',
    query: 'Delayed DBT payment and pension grievance route',
    exampleQuestions: [
      'Mera DBT scholarship ya scheme payment bank account mein nahi aaya, PFMS par kaise check karun?',
      'How do I check NPCI Aadhaar bank seeding status for DBT benefits?',
      'Old-age pension verification pending hai, official grievance kahan darj karein?',
    ],
  },
];

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    stepNumber: 'STEP 01',
    icon: 'chat_bubble_outline',
    title: 'Describe Your Problem',
    description:
      'Explain your issue in Hindi, Hinglish, or English—no technical terms or form numbers required.',
    mobileDescription: 'Explain your issue in Hindi, Hinglish, or English.',
  },
  {
    stepNumber: 'STEP 02',
    icon: 'fact_check',
    title: 'AI Finds and Checks Information',
    description:
      'Gemini understands the request, Scrapingdog discovers relevant public webpages, and our verification layer checks source relevance and dates.',
    mobileDescription:
      'Gemini understands the query, Scrapingdog fetches public pages, and dates are checked.',
  },
  {
    stepNumber: 'STEP 03',
    icon: 'checklist',
    title: 'Get Your Rescue Plan',
    description:
      'Receive understandable instructions in your language, an interactive checklist, and clickable official source links.',
    mobileDescription: 'Receive clear steps, an interactive checklist, and official links.',
  },
];

export const DISRUPTION_TABS: { id: DisruptionCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'scholarship', label: 'Scholarship Updates' },
  { id: 'payments', label: 'Payment Issues' },
  { id: 'access', label: 'Portal Access Problems' },
  { id: 'farmer', label: 'Farmer Scheme Updates' },
  { id: 'announcements', label: 'Government Announcements' },
];

export const DISRUPTION_SOURCE_TYPES: { id: DisruptionSourceType; label: string }[] = [
  { id: 'all', label: 'All Sources' },
  { id: 'official_notice', label: 'Official Notice' },
  { id: 'news_report', label: 'News Report' },
  { id: 'other_public_source', label: 'Other Public Source' },
];

/**
 * Illustrative sample entries for Service Disruption Intelligence.
 * Clearly labeled as illustrative samples; no fake live incidents, deadlines, or dates.
 */
export const DISRUPTION_SAMPLES: DisruptionItem[] = [
  {
    id: 'sample-scholarship',
    category: 'scholarship',
    sourceType: 'official_notice',
    sourceTypeLabel: 'Official Notice',
    headline: 'Example: Scholarship OTR face authentication guidance',
    summary:
      'Illustrative scenario showing how official notices regarding mobile app updates and Aadhaar biometric unlock steps are summarized once live search is connected.',
    portal: 'National Scholarship Portal',
    sourceName: 'scholarships.gov.in (Sample Source)',
    publicationDate: 'No live date',
    originalSourceUrl: 'https://scholarships.gov.in/',
    workspaceQuery: 'NSP mein face authentication error 904 aa raha hai. Kya karun?',
    isIllustrativeSample: true,
  },
  {
    id: 'sample-payments',
    category: 'payments',
    sourceType: 'news_report',
    sourceTypeLabel: 'News Report',
    headline: 'Example: DBT bank seeding & payment delay checklist',
    summary:
      'Illustrative scenario demonstrating how reported payment settlement delays and NPCI Aadhaar mapper checks appear with verified publication dates.',
    portal: 'PFMS / DBT Portal',
    sourceName: 'Public News Feed (Sample Source)',
    publicationDate: 'No live date',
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
      'Illustrative scenario for login session timeouts or scheduled weekend maintenance windows retrieved from public announcements.',
    portal: 'Citizen Portal',
    sourceName: 'Public Portal Notice (Sample Source)',
    publicationDate: 'No live date',
    originalSourceUrl: 'https://services.india.gov.in/',
    workspaceQuery: 'Portal login timeout or scheduled maintenance window',
    isIllustrativeSample: true,
  },
  {
    id: 'sample-farmer',
    category: 'farmer',
    sourceType: 'official_notice',
    sourceTypeLabel: 'Official Notice',
    headline: 'Example: Farmer scheme e-KYC & land seeding update',
    summary:
      'Illustrative scenario showing how PM-KISAN OTP e-KYC and CSC biometric verification notices are indexed for farmers.',
    portal: 'PM-KISAN Portal',
    sourceName: 'pmkisan.gov.in (Sample Source)',
    publicationDate: 'No live date',
    originalSourceUrl: 'https://pmkisan.gov.in/',
    workspaceQuery: 'PM-KISAN e-KYC problem aa raha hai, kahan check karun?',
    isIllustrativeSample: true,
  },
];

export const EXPLORE_SERVICE_CATEGORIES: ExploreCategoryItem[] = [
  {
    id: 'welfare',
    icon: 'volunteer_activism',
    title: 'Welfare & Benefits',
    mobileTitle: 'Welfare & Benefits',
    description:
      'Guidance for central and state welfare schemes, eligibility checks, and ration or housing portals.',
    relatedText: 'Ration Card · Ayushman Bharat · Social Welfare',
    query: 'Welfare schemes, ration card, and Ayushman Bharat guidance',
  },
  {
    id: 'payments',
    icon: 'payments',
    title: 'Payments & Pensions',
    mobileTitle: 'Payments & Pensions',
    description:
      'Make sense of delayed Direct Benefit Transfers (DBT), EPFO claims, and pension verification steps.',
    relatedText: 'PFMS Status · EPFO · Old-Age & Widow Pension',
    query: 'Delayed DBT payment, EPFO, or pension verification steps',
  },
  {
    id: 'education',
    icon: 'menu_book',
    title: 'Education & Examinations',
    mobileTitle: 'Education & Exams',
    description:
      'Navigate scholarship portals, OTR registrations, admit card issues, and certificate verifications.',
    relatedText: 'NSP Scholarship · SSC / UPSC · DigiLocker',
    query: 'NSP Scholarship OTR, exam admit card, or DigiLocker verification',
  },
  {
    id: 'agriculture',
    icon: 'eco',
    title: 'Agriculture & Farmer Schemes',
    mobileTitle: 'Farmer Schemes',
    description:
      'Step-by-step help for farmer registration, e-KYC, land record linking, and subsidy tracking.',
    relatedText: 'PM-KISAN · Fasal Bima Yojana · Soil Health Card',
    query: 'PM-KISAN e-KYC, land record linking, or Fasal Bima Yojana',
  },
];

export const ABOUT_PILLARS: AboutPillarItem[] = [
  {
    id: 'understandable',
    icon: 'record_voice_over',
    title: 'Understandable',
    description:
      'Information explained in familiar language—Hindi, Hinglish, or English—without bureaucratic jargon.',
  },
  {
    id: 'evidence-based',
    icon: 'link',
    title: 'Evidence-based',
    description:
      'Every instruction is connected to retrieved public source references and verification timestamps.',
  },
  {
    id: 'transparent',
    icon: 'visibility',
    title: 'Transparent',
    description:
      'Missing, outdated, or conflicting information is clearly communicated rather than hidden behind guesses.',
  },
];
