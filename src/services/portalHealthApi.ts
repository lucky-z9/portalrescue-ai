import type { PortalHealthApiResponse, PortalHealthItem } from '../types/portal';
import { resolveApiBaseUrl } from './apiConfig';
import { RescueApiError } from './rescueApi';

const API_BASE_URL = resolveApiBaseUrl();

export const INITIAL_PORTAL_HEALTH_ITEMS: PortalHealthItem[] = [
  {
    id: 'uidai',
    name: 'UIDAI',
    url: 'https://uidai.gov.in/',
    domain: 'uidai.gov.in',
    http_status: null,
    status: 'not_checked',
    checked_at: null,
    response_time_ms: null,
    detail: 'Not checked yet',
  },
  {
    id: 'incometax',
    name: 'Income Tax',
    url: 'https://www.incometax.gov.in/',
    domain: 'www.incometax.gov.in',
    http_status: null,
    status: 'not_checked',
    checked_at: null,
    response_time_ms: null,
    detail: 'Not checked yet',
  },
  {
    id: 'nsp',
    name: 'National Scholarship Portal',
    url: 'https://scholarships.gov.in/',
    domain: 'scholarships.gov.in',
    http_status: null,
    status: 'not_checked',
    checked_at: null,
    response_time_ms: null,
    detail: 'Not checked yet',
  },
  {
    id: 'umang',
    name: 'UMANG',
    url: 'https://web.umang.gov.in/',
    domain: 'web.umang.gov.in',
    http_status: null,
    status: 'not_checked',
    checked_at: null,
    response_time_ms: null,
    detail: 'Not checked yet',
  },
  {
    id: 'parivahan',
    name: 'Parivahan',
    url: 'https://parivahan.gov.in/',
    domain: 'parivahan.gov.in',
    http_status: null,
    status: 'not_checked',
    checked_at: null,
    response_time_ms: null,
    detail: 'Not checked yet',
  },
  {
    id: 'pm_kisan',
    name: 'PM-KISAN',
    url: 'https://pmkisan.gov.in/',
    domain: 'pmkisan.gov.in',
    http_status: null,
    status: 'not_checked',
    checked_at: null,
    response_time_ms: null,
    detail: 'Not checked yet',
  },
];

export async function fetchPortalHealth(
  signal?: AbortSignal,
  refresh = false
): Promise<PortalHealthApiResponse> {
  let response: Response;
  const endpoint = refresh
    ? `${API_BASE_URL}/api/portal-health?refresh=true`
    : `${API_BASE_URL}/api/portal-health`;

  try {
    response = await fetch(endpoint, {
      method: 'GET',
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    const targetDisplay = API_BASE_URL || 'http://127.0.0.1:8000';
    throw new RescueApiError(
      `Unable to reach the Portal Health backend (${targetDisplay}/api/portal-health). Ensure the FastAPI server is running.`
    );
  }

  if (!response.ok) {
    throw new RescueApiError(
      `Portal health check failed with status ${response.status}.`,
      response.status
    );
  }

  return (await response.json()) as PortalHealthApiResponse;
}
