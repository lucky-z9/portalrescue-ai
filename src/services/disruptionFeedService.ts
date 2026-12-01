import type { TranslationDictionary } from '../i18n/types';
import type {
  DisruptionCategory,
  DisruptionFeedResult,
  DisruptionItem,
  DisruptionSourceType,
  ServiceUpdatesApiResponse,
} from '../types/portal';
import { resolveApiBaseUrl } from './apiConfig';
import { RescueApiError } from './rescueApi';

const API_BASE_URL = resolveApiBaseUrl();

export interface DisruptionFilterParams {
  category: DisruptionCategory;
  portal?: string;
  sourceType: DisruptionSourceType;
  searchQuery: string;
}

export interface ScrapingdogFeedRequestOptions {
  portal?: string;
  category?: DisruptionCategory;
  sourceType?: DisruptionSourceType;
  query?: string;
  language?: string;
  refresh?: boolean;
  /** Enables conditional Google News alongside Scrapingdog Google Search. */
  includeGoogleNews?: boolean;
}

/**
 * Initial idle state before an explicit user-triggered live fetch.
 * Ensures landing page mounts make zero automatic Scrapingdog API calls.
 */
export function fetchDisruptionFeedState(
  _options?: ScrapingdogFeedRequestOptions
): DisruptionFeedResult {
  return {
    liveConnected: false,
    statusTitle: 'Ready to load live service updates',
    statusDetail:
      'Click "Load Live Updates" to fetch verified official .gov.in announcements and independent public-service news.',
    fetchedAt: null,
    items: [],
  };
}

export function mapServiceUpdatesResponse(
  api: ServiceUpdatesApiResponse,
  t: TranslationDictionary
): DisruptionFeedResult {
  const sourceTypeLabelByKey: Record<string, string> = Object.fromEntries(
    t.disruptionFeed.sourceTypes.map((st) => [st.id, st.label])
  );

  const items: DisruptionItem[] = api.items.map((raw) => ({
    id: raw.id,
    category: raw.category,
    sourceType: raw.source_type,
    sourceTypeLabel: sourceTypeLabelByKey[raw.source_type] ?? raw.source_type,
    headline: raw.headline,
    summary: raw.summary,
    portalId: raw.portal_id ?? null,
    portal: raw.portal_name,
    sourceName: raw.source_name,
    publicationDate: raw.publication_date ?? null,
    eventDate: raw.event_date ?? null,
    thumbnailUrl: raw.thumbnail_url ?? null,
    authors: raw.authors ?? [],
    originalSourceUrl: raw.original_source_url,
    workspaceQuery: raw.workspace_query,
    isIllustrativeSample: false,
  }));

  return {
    liveConnected: true,
    statusTitle: t.disruptionFeed.eyebrow,
    statusDetail: '',
    fetchedAt: api.fetched_at,
    cacheStatus: api.cache_status,
    warnings: api.warnings ?? [],
    items,
  };
}

export async function fetchLiveServiceUpdates(
  options: ScrapingdogFeedRequestOptions,
  t: TranslationDictionary,
  signal?: AbortSignal
): Promise<DisruptionFeedResult> {
  const params = new URLSearchParams();
  if (options.portal && options.portal !== 'all') {
    params.set('portal', options.portal);
  }
  if (options.category && options.category !== 'all') {
    params.set('category', options.category);
  }
  if (options.sourceType && options.sourceType !== 'all') {
    params.set('source_type', options.sourceType);
  }
  if (options.query?.trim()) {
    params.set('q', options.query.trim());
  }
  params.set('language', options.language || 'en');
  if (options.refresh) {
    params.set('refresh', 'true');
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/service-updates?${params.toString()}`, {
      method: 'GET',
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    const targetDisplay = API_BASE_URL || 'http://127.0.0.1:8000';
    throw new RescueApiError(
      `Unable to reach the Service Updates backend (${targetDisplay}/api/service-updates). Ensure the FastAPI server is running.`,
      undefined,
      'network'
    );
  }

  if (!response.ok) {
    let errorMessage = `${t.errors.backendStatusPrefix} ${response.status}.`;
    try {
      const errorBody = (await response.json()) as { detail?: string };
      if (typeof errorBody.detail === 'string' && errorBody.detail.trim()) {
        errorMessage = errorBody.detail;
      }
    } catch {
      // Keep fallback status error message.
    }
    throw new RescueApiError(errorMessage, response.status, 'http');
  }

  const data = (await response.json()) as ServiceUpdatesApiResponse;
  return mapServiceUpdatesResponse(data, t);
}

export function filterDisruptionItems(
  items: DisruptionItem[],
  { category, portal = 'all', sourceType, searchQuery }: DisruptionFilterParams
): DisruptionItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const normalizedPortal = portal.trim().toLowerCase();

  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (sourceType !== 'all' && item.sourceType !== sourceType) {
      return false;
    }
    if (normalizedPortal && normalizedPortal !== 'all') {
      const itemPortalId = (item.portalId || '').toLowerCase();
      const itemPortalName = item.portal.toLowerCase();
      const matched =
        itemPortalId === normalizedPortal ||
        (normalizedPortal === 'pm_kisan' && itemPortalName.includes('pm-kisan')) ||
        (normalizedPortal === 'income_tax' && itemPortalName.includes('income tax')) ||
        (normalizedPortal !== 'pm_kisan' &&
          normalizedPortal !== 'income_tax' &&
          itemPortalName.includes(normalizedPortal));
      if (!matched) {
        return false;
      }
    }
    if (!normalizedQuery) {
      return true;
    }

    const haystack = [
      item.headline,
      item.summary,
      item.portal,
      item.sourceName,
      item.sourceTypeLabel,
      item.publicationDate ?? '',
      item.eventDate ?? '',
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}
