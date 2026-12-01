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
  | 'reachable'
  | 'responding_with_error'
  | 'unable_to_verify'
  | 'timed_out'
  | 'unreachable'
  | 'not_checked';

export type PortalScraperHealthStatus =
  | 'success'
  | 'blocked'
  | 'challenge'
  | 'captcha'
  | 'empty_html'
  | 'auth_failed'
  | 'rate_limited'
  | 'timed_out'
  | 'failed'
  | 'not_configured';

export interface PortalDirectCheckResult {
  status: PortalReachabilityStatus;
  http_status: number | null;
  response_time_ms: number | null;
  checked_at: string | null;
  detail: string;
}

export interface PortalScraperCheckResult {
  status: PortalScraperHealthStatus;
  usable_content: boolean;
  origin_http_status: number | null;
  content_length: number | null;
  title: string | null;
  response_time_ms: number | null;
  checked_at: string | null;
  detail: string;
}

export interface PortalHealthOverallSummary {
  total_portals: number;
  reachable_count: number;
  responding_with_error_count: number;
  unable_to_verify_count: number;
  timed_out_count: number;
  unreachable_count: number;
  direct_reachable_count: number;
  scraper_usable_count: number;
}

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
  direct_check?: PortalDirectCheckResult | null;
  scraper_check?: PortalScraperCheckResult | null;
}

export interface PortalHealthApiResponse {
  checked_at: string;
  cached?: boolean;
  note: string;
  overall_summary?: PortalHealthOverallSummary | null;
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
  portalId?: string | null;
  portal: string;
  sourceName: string;
  publicationDate: string | null;
  eventDate?: string | null;
  thumbnailUrl?: string | null;
  authors?: string[];
  originalSourceUrl: string;
  workspaceQuery: string;
  isIllustrativeSample: boolean;
}

export interface ServiceUpdatesApiItem {
  id: string;
  headline: string;
  summary: string;
  original_source_url: string;
  normalized_domain?: string | null;
  source_name: string;
  source_type: Exclude<DisruptionSourceType, 'all'>;
  portal_id?: string | null;
  portal_name: string;
  category: Exclude<DisruptionCategory, 'all'>;
  publication_date?: string | null;
  event_date?: string | null;
  thumbnail_url?: string | null;
  authors: string[];
  workspace_query: string;
}

export interface ServiceUpdatesApiResponse {
  items: ServiceUpdatesApiItem[];
  total: number;
  fetched_at: string;
  cache_status: 'fresh' | 'cached' | 'partial_warnings';
  warnings: string[];
  rejected_unapproved_urls_count: number;
  duplicate_items_removed: number;
  credit_info: Record<string, string>;
}

export interface DisruptionFeedResult {
  liveConnected: boolean;
  statusTitle: string;
  statusDetail: string;
  fetchedAt?: string | null;
  cacheStatus?: 'fresh' | 'cached' | 'partial_warnings';
  warnings?: string[];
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

export interface AiOverviewReference {
  title: string;
  link: string;
  snippet: string;
  source?: string | null;
  normalized_domain?: string | null;
}

export interface AiOverviewEvidence {
  available: boolean;
  summary_text: string;
  text_blocks: string[];
  references: AiOverviewReference[];
  rejected_references_count: number;
  source_mode: string;
}

export interface EvidenceBundle {
  user_question: string;
  detected_portal: string | null;
  detected_portal_id: string | null;
  portal_support_tier: 'mvp_supported' | 'planned' | 'unknown';
  detected_service?: string | null;
  detected_problem_category?: string | null;
  detected_error_code: string | null;
  search_query_used: string | null;
  retrieval_status:
    | 'sufficient_evidence'
    | 'snippet_only_evidence'
    | 'conflicting_evidence'
    | 'no_search_results'
    | 'extraction_failed'
    | 'insufficient_evidence'
    | 'search_failed';
  has_full_webpage_evidence: boolean;
  has_search_snippet_evidence: boolean;
  evidence_addresses_problem?: boolean;
  homepage_only_evidence?: boolean;
  has_conflicting_evidence?: boolean;
  conflict_notes?: string[];
  duplicate_sources_removed?: number;
  untrusted_data_notice: string;
  privacy_warnings: string[];
  missing_context: string[];
  clarification_questions: string[];
  ai_overview?: AiOverviewEvidence | null;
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

export type EvidenceStatusLabel =
  | 'Official information extracted'
  | 'Official search snippet only'
  | 'Insufficient evidence'
  | 'Conflicting official information'
  | 'Source unavailable';

export interface StructuredProblemIdentified {
  portal_name?: string | null;
  portal_id?: string | null;
  portal_support_tier: 'mvp_supported' | 'planned' | 'unknown';
  service_name?: string | null;
  troubleshooting_category?: string | null;
  reported_issue: string;
  error_code?: string | null;
  short_explanation: string;
  missing_information: string[];
  evidence_addresses_problem: boolean;
}

export interface StructuredEvidenceSummary {
  what_sources_confirm: string;
  ai_overview_summary?: string | null;
  evidence_source_kind:
    | 'extracted_webpage'
    | 'search_snippet'
    | 'mixed'
    | 'demo_sample'
    | 'none';
  extracted_page_count: number;
  snippet_count: number;
  failed_count: number;
  duplicate_sources_removed: number;
  rejected_unapproved_urls_count: number;
  homepage_only_warning?: string | null;
  conflicting_information_detected: boolean;
  conflict_notes: string[];
  source_references: string[];
}

export interface StructuredRecommendedStep {
  step_number: number;
  title: string;
  instruction: string;
  mobile_text: string;
  supporting_source_title: string;
  supporting_source_url: string;
  evidence_type: 'full_webpage' | 'search_snippet' | 'demo_sample';
}

export interface StructuredGroundedRequirement {
  requirement: string;
  requirement_type: 'document' | 'condition';
  supporting_source_title: string;
  supporting_source_url: string;
  evidence_type: 'full_webpage' | 'search_snippet' | 'demo_sample';
}

export interface StructuredRequiredDocumentsConditions {
  has_confirmed_requirements: boolean;
  items: StructuredGroundedRequirement[];
  status_note: string;
}

export interface StructuredWarningsPrecautions {
  items: string[];
  sensitive_data_never_requested_note: string;
}

export interface StructuredEvidenceStatus {
  code: string;
  label: EvidenceStatusLabel;
  detail: string;
  clarification_needed: boolean;
  clarification_questions: string[];
}

export interface StructuredRescuePlan {
  problem_identified: StructuredProblemIdentified;
  evidence_summary: StructuredEvidenceSummary;
  recommended_steps: StructuredRecommendedStep[];
  required_documents_or_conditions: StructuredRequiredDocumentsConditions;
  warnings_and_precautions: StructuredWarningsPrecautions;
  evidence_status: StructuredEvidenceStatus;
}

export interface WorkspaceStateContent {
  state: WorkspaceVerificationState;
  mode?: RescueMode;
  demoMode?: boolean;
  geminiEnabled?: boolean;
  openrouterEnabled?: boolean;
  aiProvider?: 'openrouter' | 'gemini' | 'none' | null;
  evidenceOnly?: boolean;
  aiStatusNotice?: string | null;
  detectedPortal?: string | null;
  detectedErrorCode?: string | null;
  evidenceStatus?: string | null;
  limitations?: string[];
  evidenceBundle?: EvidenceBundle | null;
  structuredRescue?: StructuredRescuePlan | null;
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
  openrouter_enabled?: boolean;
  ai_provider?: 'openrouter' | 'gemini' | 'none' | null;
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
  structured_rescue?: StructuredRescuePlan | null;
}
