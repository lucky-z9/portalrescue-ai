import type { UiLanguage } from '../i18n/types';

export type SiteLanguage = UiLanguage;

export type InputModality = 'typed' | 'voice';

export type DetectedLanguage = 'en' | 'hi' | 'hinglish';

export type WorkspaceVerificationState =
  | 'supported'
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

export type DisruptionSourceTypeLabel = string;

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

export type BackendVerificationStatus =
  | 'supported'
  | 'preview'
  | 'partial'
  | 'unconfirmed'
  | 'error';

export type RescueMode = 'demo' | 'live_evidence_only' | 'live_ai';

export interface EvidenceItem {
  user_question: string;
  detected_portal: string | null;
  detected_error_code: string | null;
  official_source_url: string;
  normalized_domain: string | null;
  page_title: string | null;
  extracted_content: string;
  evidence_type: 'search_snippet' | 'full_webpage';
  retrieval_status:
    | 'extracted'
    | 'snippet_only'
    | 'blocked'
    | 'extraction_failed'
    | 'empty_content'
    | 'timed_out';
  content_trust_level: 'untrusted_external_webpage' | 'untrusted_search_snippet';
  publication_date: string | null;
  headings: string[];
  instructions: string[];
  failure_reason: string | null;
}

export interface EvidenceBundle {
  user_question: string;
  detected_portal: string | null;
  detected_portal_id: string | null;
  portal_support_tier: 'mvp_supported' | 'planned' | 'unknown';
  detected_error_code: string | null;
  search_query_used: string | null;
  retrieval_status:
    | 'sufficient_evidence'
    | 'snippet_only_evidence'
    | 'no_search_results'
    | 'extraction_failed'
    | 'insufficient_evidence'
    | 'search_failed';
  has_full_webpage_evidence: boolean;
  has_search_snippet_evidence: boolean;
  untrusted_data_notice: string;
  privacy_warnings: string[];
  missing_context: string[];
  clarification_questions: string[];
  search_snippets: EvidenceItem[];
  webpage_evidence: EvidenceItem[];
  failed_extractions: EvidenceItem[];
  rejected_unapproved_urls_count: number;
  status_message: string;
}

export interface OfficialSourceReference {
  title: string;
  domain: string;
  url: string;
  meta: string;
  mobileMeta: string;
  evidenceType?: 'full_webpage' | 'search_snippet' | 'failed_extraction' | null;
  extractionStatus?: string | null;
  snippet?: string | null;
  extractedContent?: string | null;
  publicationDate?: string | null;
  headings?: string[];
  instructions?: string[];
  failureReason?: string | null;
}

export interface WorkspaceStateContent {
  state: WorkspaceVerificationState;
  mode?: RescueMode;
  demoMode?: boolean;
  geminiEnabled?: boolean;
  evidenceOnly?: boolean;
  aiStatusNotice?: string | null;
  detectedPortal?: string | null;
  detectedErrorCode?: string | null;
  evidenceStatus?: string | null;
  limitations?: string[];
  evidenceBundle?: EvidenceBundle | null;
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

export interface RescueApiRequest {
  question: string;
  language?: DetectedLanguage;
  demo_mode?: boolean;
}

export interface RescueApiResponse {
  mode?: RescueMode;
  demo_mode: boolean;
  demo_notice: string;
  gemini_enabled?: boolean;
  evidence_only?: boolean;
  ai_status_notice?: string | null;
  is_sample_match: boolean;
  query: string;
  detected_portal?: string | null;
  detected_error_code?: string | null;
  detected_language: DetectedLanguage;
  response_language: DetectedLanguage;
  verification_status: BackendVerificationStatus;
  verification_label: string;
  title: string;
  explanation_heading: string;
  explanation: string;
  likely_cause?: string | null;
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
  limitations?: string[];
  model_used?: string | null;
  evidence_status?: string | null;
  evidence_bundle?: EvidenceBundle | null;
  sources: {
    title: string;
    domain: string;
    url: string;
    meta: string;
    mobile_meta: string;
    evidence_type?: 'full_webpage' | 'search_snippet' | 'failed_extraction' | null;
    extraction_status?: string | null;
    snippet?: string | null;
    extracted_content?: string | null;
    publication_date?: string | null;
    headings?: string[];
    instructions?: string[];
    failure_reason?: string | null;
  }[];
}
