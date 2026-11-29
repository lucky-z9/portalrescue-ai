import type {
  DisruptionCategory,
  DisruptionFeedResult,
  DisruptionItem,
  DisruptionSourceType,
} from '../types/portal';

export interface DisruptionFilterParams {
  category: DisruptionCategory;
  sourceType: DisruptionSourceType;
  searchQuery: string;
}

export interface ScrapingdogFeedRequestOptions {
  category?: DisruptionCategory;
  sourceType?: DisruptionSourceType;
  query?: string;
  /** Enables conditional Google News alongside Scrapingdog Google Search once integrated. */
  includeGoogleNews?: boolean;
}

/**
 * Scrapingdog Google Search & conditional Google News integration boundary.
 * Returns a transparent disconnected state until the backend Scrapingdog pipeline is wired.
 */
export function fetchDisruptionFeedState(
  _options?: ScrapingdogFeedRequestOptions
): DisruptionFeedResult {
  return {
    liveConnected: false,
    statusTitle: 'Live updates not connected yet',
    statusDetail:
      'Live incident headlines, official announcements, and verified publication dates are not fetched yet. They will populate once Scrapingdog Google Search and conditional Google News are connected.',
    items: [],
  };
}

export function filterDisruptionItems(
  items: DisruptionItem[],
  { category, sourceType, searchQuery }: DisruptionFilterParams
): DisruptionItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (sourceType !== 'all' && item.sourceType !== sourceType) {
      return false;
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
      item.publicationDate,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}
