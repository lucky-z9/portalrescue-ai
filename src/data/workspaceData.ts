import type {
  ChatMessage,
  WorkspaceStateContent,
  WorkspaceVerificationState,
} from '../types/portal';

/**
 * Default illustrative query from the Stitch Rescue Workspace design reference.
 */
export const ILLUSTRATIVE_WORKSPACE_QUERY =
  'NSP mein face authentication error 904 aa raha hai. Kya karun?';

export const INITIAL_SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    sender: 'user',
    label: 'Original Question',
    timestamp: '10:02 AM',
    text: ILLUSTRATIVE_WORKSPACE_QUERY,
    isSample: true,
  },
  {
    id: 'msg-2',
    sender: 'assistant',
    label: 'PortalRescue AI',
    timestamp: '10:02 AM',
    text: 'Mainne official NSP aur UIDAI AadhaarFaceRD guidelines check ki hain. Right panel mein step-by-step rescue plan aur verified official links dekhein.',
    isSample: true,
  },
];

export const MOBILE_AGENT_SUMMARY_LINES: string[] = [
  'Gemini: Hinglish · NSP Face Auth 904',
  'Scrapingdog: 4 official .gov.in results',
  'Fetched: scholarships.gov.in (HTTP 200)',
  'Checked: Sample prototype record (not live)',
];

const SHARED_NSP_CHECKLIST = [
  {
    id: 'step-1',
    title: 'Update the AadhaarFaceRD application',
    description: 'Google Play Store se official UIDAI AadhaarFaceRD app update karein.',
    mobileText: 'Update the AadhaarFaceRD application from Play Store.',
  },
  {
    id: 'step-2',
    title: 'Check Aadhaar biometric lock/unlock status',
    description:
      'myAadhaar portal par login karke biometric unlock karein aur 10 minute baad retry karein.',
    mobileText: 'Check Aadhaar biometric lock/unlock status on myAadhaar.',
  },
  {
    id: 'step-3',
    title: 'Follow the instructions on the official NSP grievance page',
    description:
      'Agar error bana rahe, toh NSP Grievance portal par OTR reference ke saath ticket raise karein.',
    mobileText: 'Follow instructions on the official NSP grievance page.',
  },
];

const SHARED_NSP_SOURCES = [
  {
    title: 'NSP OTR & Face Authentication FAQ',
    domain: 'scholarships.gov.in',
    url: 'https://scholarships.gov.in',
    meta: 'scholarships.gov.in · Illustrative sample reference (not live)',
    mobileMeta: 'scholarships.gov.in · Illustrative sample',
  },
];

/**
 * Five verification state previews directly matching the Stitch Rescue Workspace
 * Desktop specification (`supported`, `partial`, `unconfirmed`, `processing`, `error`).
 */
export const WORKSPACE_STATES: Record<
  Exclude<WorkspaceVerificationState, 'supported'>,
  WorkspaceStateContent
> = {
  preview: {
    state: 'preview',
    label: 'Preview',
    badgeText: 'PREVIEW',
    badgeIcon: 'visibility',
    badgeClasses: 'bg-primary-container text-on-primary-container',
    title: 'Sample guidance preview (NSP Error 904)',
    explanationHeading: 'Explanation (Hinglish · Demo Preview)',
    explanation:
      'Yeh ek DEMO MODE example hai. NSP OTR face authentication mein Error 904 tab aata hai jab aapke phone mein AadhaarFaceRD app purana ho ya aapka Aadhaar biometric lock on ho. Niche diye gaye sample steps dekhein.',
    timelineTimestamp: 'DEMO MODE · Not live',
    timelineSteps: [
      {
        id: 't1',
        title: '1. Understanding user query',
        detail: 'Demo parser · Hinglish · NSP Face Auth 904',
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
        detail: 'Skipped in DEMO MODE (not connected)',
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
        detail: 'Live verification pending external API setup',
        status: 'pending',
      },
      {
        id: 't6',
        title: '6. Preparing rescue plan',
        detail: 'Loaded 3 illustrative sample steps (Preview)',
        status: 'done',
      },
    ],
    checklist: SHARED_NSP_CHECKLIST,
    requiredDetails:
      'Illustrative sample details: NSP OTR Reference Number, registered mobile number (for myAadhaar OTP), and latest AadhaarFaceRD app.',
    warningText:
      'DEMO MODE — NOT LIVE: Never share your Aadhaar number, OTP, or NSP password with any third-party agent or unverified website.',
    sources: SHARED_NSP_SOURCES,
  },
  partial: {
    state: 'partial',
    label: 'Partially Confirmed',
    badgeText: 'PARTIALLY CONFIRMED',
    badgeIcon: 'info',
    badgeClasses: 'bg-warning-container text-on-warning-container',
    title: 'Partial guidance found',
    explanationHeading: 'Explanation (English)',
    explanation:
      'Official FAQ confirms AadhaarFaceRD update is required, but state-specific scholarship deadline extensions could not be verified from the retrieved page.',
    timelineTimestamp: 'Illustrative sample · Not live',
    timelineSteps: [
      {
        id: 't1',
        title: '1. Understanding user query',
        detail: 'Gemini · Hinglish · NSP Face Auth 904',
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
        detail: '2 official pages retrieved (sample)',
        status: 'done',
      },
      {
        id: 't4',
        title: '4. Fetching official webpages',
        detail: 'HTTP 200 · scholarships.gov.in (sample)',
        isMonoDetail: true,
        status: 'done',
      },
      {
        id: 't5',
        title: '5. Checking relevance & dates',
        detail: 'State deadline details missing in source',
        status: 'active',
      },
      {
        id: 't6',
        title: '6. Preparing rescue plan',
        detail: 'Partial steps only — verify deadlines directly',
        status: 'done',
      },
    ],
    checklist: SHARED_NSP_CHECKLIST,
    requiredDetails:
      'NSP OTR Reference Number and official state scholarship portal notice if applying under a state scheme.',
    warningText:
      'Some details could not be verified from retrieved sources. Confirm state-specific deadlines directly on scholarships.gov.in.',
    sources: SHARED_NSP_SOURCES,
  },
  unconfirmed: {
    state: 'unconfirmed',
    label: 'Not Confirmed',
    badgeText: 'NOT CONFIRMED',
    badgeIcon: 'error',
    badgeClasses: 'bg-error-container text-on-error-container',
    title: 'Sources could not confirm this issue',
    explanationHeading: 'Verification Notice',
    explanation:
      'Reliable official evidence could not be confirmed or sources conflict. Please check directly on scholarships.gov.in rather than relying on unverified steps.',
    timelineTimestamp: 'Illustrative sample · Not live',
    timelineSteps: [
      {
        id: 't1',
        title: '1. Understanding user query',
        detail: 'Query parsed (prototype preview)',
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
        detail: 'No unambiguous official confirmation',
        status: 'error',
      },
      {
        id: 't4',
        title: '4. Fetching official webpages',
        detail: 'Conflicting or missing official page',
        status: 'error',
      },
      {
        id: 't5',
        title: '5. Checking relevance & dates',
        detail: 'Unable to confirm current guidance',
        status: 'error',
      },
      {
        id: 't6',
        title: '6. Preparing rescue plan',
        detail: 'Withheld unverified steps',
        status: 'pending',
      },
    ],
    checklist: [],
    requiredDetails:
      'Visit the official portal directly or contact the official department helpdesk listed on .gov.in.',
    warningText:
      'PortalRescue AI does not guess steps when official sources cannot confirm the answer.',
    sources: SHARED_NSP_SOURCES,
  },
  processing: {
    state: 'processing',
    label: 'Processing',
    badgeText: 'CHECKING SOURCES',
    badgeIcon: 'hourglass_top',
    badgeClasses: 'bg-secondary text-on-secondary',
    title: 'Fetching & verifying official pages...',
    explanationHeading: 'In Progress (Preview State)',
    explanation:
      'Scrapingdog has retrieved candidate official pages. Verifying publication dates and relevance before generating your rescue plan.',
    timelineTimestamp: 'Checking in progress...',
    timelineSteps: [
      {
        id: 't1',
        title: '1. Understanding user query',
        detail: 'Detected language & portal intent',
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
        detail: 'Retrieving official .gov.in results...',
        status: 'active',
      },
      {
        id: 't4',
        title: '4. Fetching official webpages',
        detail: 'Waiting for page retrieval...',
        status: 'pending',
      },
      {
        id: 't5',
        title: '5. Checking relevance & dates',
        detail: 'Queued for verification',
        status: 'pending',
      },
      {
        id: 't6',
        title: '6. Preparing rescue plan',
        detail: 'Pending verification completion',
        status: 'pending',
      },
    ],
    checklist: [],
    requiredDetails: 'Checking official source requirements...',
    warningText:
      'Never share your Aadhaar number, OTP, or password while waiting for guidance.',
    sources: [],
  },
  error: {
    state: 'error',
    label: 'API Error',
    badgeText: 'VERIFICATION ERROR',
    badgeIcon: 'cloud_off',
    badgeClasses: 'bg-error-container text-on-error-container',
    title: 'Unable to reach live search service',
    explanationHeading: 'Connection / Service Error',
    explanation:
      'The official portal or search service timed out. Please retry in a few moments or visit scholarships.gov.in directly.',
    timelineTimestamp: 'Service unavailable (preview)',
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
        detail: 'Search query prepared',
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
        title: '6. Preparing rescue plan',
        detail: 'Unable to generate verified plan',
        status: 'pending',
      },
    ],
    checklist: [],
    requiredDetails:
      'No verified requirements could be loaded while the verification service is unreachable.',
    warningText:
      'Do not trust third-party mirror sites if an official portal fails to load. Retry later or verify official URLs carefully.',
    sources: SHARED_NSP_SOURCES,
  },
};
