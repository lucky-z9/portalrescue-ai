import type {
  RescueApiRequest,
  RescueApiResponse,
  WorkspaceStateContent,
} from '../types/portal';
import { resolveApiBaseUrl } from './apiConfig';

const API_BASE_URL = resolveApiBaseUrl();

export class RescueApiError extends Error {
  statusCode?: number;
  errorKind: 'network' | 'http';

  constructor(
    message: string,
    statusCode?: number,
    errorKind: 'network' | 'http' = 'http'
  ) {
    super(message);
    this.name = 'RescueApiError';
    this.statusCode = statusCode;
    this.errorKind = errorKind;
  }
}

export async function fetchRescuePlan(
  payload: RescueApiRequest
): Promise<RescueApiResponse> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/api/rescue`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    const targetDisplay = API_BASE_URL || 'http://127.0.0.1:8000';
    throw new RescueApiError(
      `Unable to connect to the PortalRescue AI backend (${targetDisplay}). Please ensure the FastAPI server is running.`,
      undefined,
      'network'
    );
  }

  if (!response.ok) {
    let errorMessage = `Backend request failed with status ${response.status}.`;
    try {
      const errorBody = (await response.json()) as {
        detail?: string | Array<{ msg?: string }>;
      };
      if (typeof errorBody.detail === 'string') {
        errorMessage = errorBody.detail;
      } else if (Array.isArray(errorBody.detail) && errorBody.detail[0]?.msg) {
        errorMessage = errorBody.detail[0].msg.replace(/^Value error,\s*/i, '');
      }
    } catch {
      // Keep default status message when JSON body is unavailable.
    }
    throw new RescueApiError(errorMessage, response.status, 'http');
  }

  return (await response.json()) as RescueApiResponse;
}

export function mapApiResponseToWorkspaceContent(
  api: RescueApiResponse
): WorkspaceStateContent {
  const badgeMap: Record<
    RescueApiResponse['verification_status'],
    { icon: string; classes: string }
  > = {
    supported: {
      icon: 'verified',
      classes: 'bg-success-container text-on-success-container',
    },
    preview: {
      icon: 'visibility',
      classes: 'bg-primary-container text-on-primary-container',
    },
    partial: {
      icon: 'info',
      classes: 'bg-warning-container text-on-warning-container',
    },
    unconfirmed: {
      icon: 'error',
      classes: 'bg-error-container text-on-error-container',
    },
    error: {
      icon: 'cloud_off',
      classes: 'bg-error-container text-on-error-container',
    },
  };

  const badge = badgeMap[api.verification_status];

  return {
    state: api.verification_status,
    mode:
      api.mode ??
      (api.demo_mode
        ? 'demo'
        : api.evidence_only
        ? 'live_evidence_only'
        : 'live_ai'),
    demoMode: api.demo_mode,
    geminiEnabled: Boolean(api.gemini_enabled),
    openrouterEnabled: Boolean(api.openrouter_enabled),
    aiProvider: api.ai_provider ?? null,
    evidenceOnly: Boolean(api.evidence_only),
    aiStatusNotice: api.ai_status_notice ?? null,
    detectedPortal: api.detected_portal ?? null,
    detectedErrorCode: api.detected_error_code ?? null,
    evidenceStatus: api.evidence_status ?? null,
    limitations: api.limitations ?? [],
    evidenceBundle: api.evidence_bundle ?? null,
    structuredRescue: api.structured_rescue ?? null,
    label: api.verification_label,
    badgeText: api.verification_label,
    badgeIcon: badge.icon,
    badgeClasses: badge.classes,
    title: api.title,
    explanationHeading: api.explanation_heading,
    explanation: api.explanation,
    timelineTimestamp: api.timeline_timestamp,
    timelineSteps: api.timeline_steps.map((step) => ({
      id: step.id,
      title: step.title,
      detail: step.detail,
      isMonoDetail: step.is_mono_detail,
      status: step.status,
    })),
    checklist: api.checklist.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      mobileText: item.mobile_text,
    })),
    requiredDetails: api.required_details,
    warningText: api.warning_text,
    sources: api.sources.map((src) => ({
      title: src.title,
      domain: src.domain,
      url: src.url,
      meta: src.meta,
      mobileMeta: src.mobile_meta,
      evidenceType: src.evidence_type ?? null,
      extractionStatus: src.extraction_status ?? null,
      snippet: src.snippet ?? null,
      extractedContent: src.extracted_content ?? null,
      publicationDate: src.publication_date ?? null,
      headings: src.headings ?? [],
      instructions: src.instructions ?? [],
      failureReason: src.failure_reason ?? null,
    })),
  };
}
