import type {
  RescueApiRequest,
  RescueApiResponse,
  WorkspaceStateContent,
} from '../types/portal';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:8000';

export class RescueApiError extends Error {
  statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'RescueApiError';
    this.statusCode = statusCode;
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
    throw new RescueApiError(
      `Unable to connect to the PortalRescue AI backend (${API_BASE_URL}). Please ensure the FastAPI server is running.`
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
    throw new RescueApiError(errorMessage, response.status);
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
    })),
  };
}
