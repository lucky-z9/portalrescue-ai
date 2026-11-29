export type SiteLanguage = 'en' | 'hi';

export type DetectedLanguage = 'en' | 'hi' | 'hinglish';

export type WorkspaceVerificationState =
  | 'preview'
  | 'partial'
  | 'unconfirmed'
  | 'processing'
  | 'error';

export type DisruptionCategory =
  | 'all'
  | 'scholarship'
  | 'payments'
  | 'access'
  | 'farmer'
  | 'announcements';

export type DisruptionSourceType =
  | 'all'
  | 'official_notice'
  | 'news_report'
  | 'other_public_source';

export type DisruptionSourceTypeLabel =
  | 'Official Notice'
  | 'News Report'
  | 'Other Public Source';

export type PortalReachabilityStatus =
  | 'Reachable'
  | 'Unreachable'
  | 'Unable to Verify'
  | 'Not Checked';

export interface PortalHealthItem {
  id: string;
  name: string;
  url: string;
  domain: string;
  http_status: number | null;
  status: PortalReachabilityStatus;
  checked_at: string | null;
  response_time_ms: number | null;
  detail: string;
}

export interface PortalHealthApiResponse {
  checked_at: string;
  note: string;
  portals: PortalHealthItem[];
}

export interface ExampleQueryChip {
  id: string;
  label: string;
  mobileLabel: string;
  query: string;
  mobileQuery: string;
}

export type ServiceCategoryId =
  | 'aadhaar'
  | 'pan'
  | 'scholarship'
  | 'exams'
  | 'farmer'
  | 'payments';

export interface ServiceDiscoveryItem {
  id: ServiceCategoryId;
  icon: string;
  title: string;
  shortLabel: string;
  description: string;
  bullets: string[];
  mobileSummary: string;
  query: string;
  exampleQuestions: string[];
}

export interface HowItWorksStep {
  stepNumber: string;
  icon: string;
  title: string;
  description: string;
  mobileDescription: string;
}

export interface DisruptionItem {
  id: string;
  category: Exclude<DisruptionCategory, 'all'>;
  sourceType: Exclude<DisruptionSourceType, 'all'>;
  sourceTypeLabel: DisruptionSourceTypeLabel;
  headline: string;
  summary: string;
  portal: string;
  sourceName: string;
  publicationDate: string;
  originalSourceUrl: string;
  workspaceQuery: string;
  isIllustrativeSample: boolean;
}

export interface DisruptionFeedResult {
  liveConnected: boolean;
  statusTitle: string;
  statusDetail: string;
  items: DisruptionItem[];
}

export interface ExploreCategoryItem {
  id: string;
  icon: string;
  title: string;
  mobileTitle: string;
  description: string;
  relatedText: string;
  query: string;
}

export interface AboutPillarItem {
  id: string;
  icon: string;
  title: string;
  description: string;
}

export type TimelineStepStatus = 'done' | 'active' | 'pending' | 'error';

export interface AgentTimelineStep {
  id: string;
  title: string;
  detail: string;
  isMonoDetail?: boolean;
  status: TimelineStepStatus;
}

export interface RescueChecklistItem {
  id: string;
  title: string;
  description: string;
  mobileText: string;
}

export interface OfficialSourceReference {
  title: string;
  domain: string;
  url: string;
  meta: string;
  mobileMeta: string;
}

export interface WorkspaceStateContent {
  state: WorkspaceVerificationState;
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

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  label: string;
  timestamp: string;
  text: string;
  isSample?: boolean;
}

export type BackendVerificationStatus = 'preview' | 'partial' | 'unconfirmed' | 'error';

export interface RescueApiRequest {
  question: string;
  language?: DetectedLanguage;
}

export interface RescueApiResponse {
  demo_mode: boolean;
  demo_notice: string;
  is_sample_match: boolean;
  query: string;
  detected_language: DetectedLanguage;
  response_language: DetectedLanguage;
  verification_status: BackendVerificationStatus;
  verification_label: string;
  title: string;
  explanation_heading: string;
  explanation: string;
  assistant_message: string;
  timeline_timestamp: string;
  timeline_steps: {
    id: string;
    title: string;
    detail: string;
    is_mono_detail: boolean;
    status: TimelineStepStatus;
  }[];
  checklist: {
    id: string;
    title: string;
    description: string;
    mobile_text: string;
  }[];
  required_details: string;
  warning_text: string;
  sources: {
    title: string;
    domain: string;
    url: string;
    meta: string;
    mobile_meta: string;
  }[];
}
