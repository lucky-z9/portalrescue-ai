import { useMemo, useRef, useState } from 'react';
import { useTranslation } from '../../i18n/LanguageContext';
import {
  fetchDisruptionFeedState,
  fetchLiveServiceUpdates,
  filterDisruptionItems,
} from '../../services/disruptionFeedService';
import { RescueApiError } from '../../services/rescueApi';
import type {
  DisruptionCategory,
  DisruptionFeedResult,
  DisruptionSourceType,
} from '../../types/portal';
import { MaterialIcon } from '../MaterialIcon';
import { DisruptionCard } from './DisruptionCard';

export function DisruptionFeedSection() {
  const { language, t, fontClass } = useTranslation();
  const df = t.disruptionFeed;

  const [selectedCategory, setSelectedCategory] = useState<DisruptionCategory>('all');
  const [selectedPortal, setSelectedPortal] = useState<string>('all');
  const [selectedSourceType, setSelectedSourceType] =
    useState<DisruptionSourceType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [liveFeed, setLiveFeed] = useState<DisruptionFeedResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [showDemoSamples, setShowDemoSamples] = useState(false);
  const activeRequestRef = useRef<AbortController | null>(null);

  const initialState = useMemo(() => fetchDisruptionFeedState(), []);
  const hasLoadedLive = Boolean(liveFeed?.liveConnected);

  const handleLoadOrRefreshLive = async (refresh: boolean) => {
    activeRequestRef.current?.abort();
    const controller = new AbortController();
    activeRequestRef.current = controller;

    setShowDemoSamples(false);
    setIsLoading(true);
    setApiError(null);

    try {
      const result = await fetchLiveServiceUpdates(
        {
          portal: selectedPortal,
          category: selectedCategory,
          sourceType: selectedSourceType,
          query: searchQuery,
          language,
          refresh,
          includeGoogleNews: true,
        },
        t,
        controller.signal
      );
      setLiveFeed(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (err instanceof RescueApiError) {
        setApiError(
          err.errorKind === 'network' ? t.errors.backendUnreachable : err.message
        );
      } else {
        setApiError(df.errorFallback);
      }
    } finally {
      if (activeRequestRef.current === controller) {
        setIsLoading(false);
      }
    }
  };

  const sourceItems = hasLoadedLive
    ? liveFeed?.items ?? []
    : showDemoSamples
    ? df.samples
    : [];

  const visibleItems = useMemo(
    () =>
      filterDisruptionItems(sourceItems, {
        category: selectedCategory,
        portal: selectedPortal,
        sourceType: selectedSourceType,
        searchQuery,
      }),
    [sourceItems, selectedCategory, selectedPortal, selectedSourceType, searchQuery]
  );

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedPortal !== 'all' ||
    selectedSourceType !== 'all' ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSelectedPortal('all');
    setSelectedSourceType('all');
    setSearchQuery('');
  };

  const cacheBadgeText =
    liveFeed?.cacheStatus === 'cached' ? df.cacheCachedLabel : df.cacheFreshLabel;

  return (
    <section
      id="service-updates"
      className={`bg-surface-subtle px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle ${fontClass}`}
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        {/* Section Heading & Explicit Load / Refresh Controls */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-md md:mb-gutter-lg">
          <div className="max-w-2xl">
            <span className="hidden md:inline font-label text-label-sm text-primary uppercase tracking-wider">
              {df.eyebrow}
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface md:mt-1 mb-1 md:mb-gutter-sm">
              {df.heading}
            </h2>
            <p className="font-body text-body-md md:text-body-lg text-on-surface-variant">
              {df.subcopy}
            </p>
            {hasLoadedLive && liveFeed?.fetchedAt && (
              <p className="font-mono text-mono-sm text-on-surface-variant mt-1 flex flex-wrap items-center gap-gutter-xs">
                <span>
                  {df.lastFetchedLabel}: {liveFeed.fetchedAt}
                </span>
                <span className="px-2 py-0.5 rounded bg-surface border border-outline-subtle text-label-sm font-label">
                  {cacheBadgeText}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs self-start md:self-auto">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void handleLoadOrRefreshLive(hasLoadedLive)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-label-lg min-h-[42px] transition-colors duration-state-change"
            >
              <MaterialIcon
                name={hasLoadedLive ? 'refresh' : 'newspaper'}
                className={`text-[18px] ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>
                {isLoading
                  ? df.loadingText
                  : hasLoadedLive
                  ? df.refreshBtn
                  : df.loadLiveBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowDemoSamples((prev) => !prev);
                setApiError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-outline bg-surface hover:bg-surface-container text-on-surface font-label text-label-md min-h-[42px] transition-colors duration-state-change"
            >
              <MaterialIcon name="visibility" className="text-[17px] text-primary" />
              <span>
                {showDemoSamples && !hasLoadedLive
                  ? df.demoToggleHideBtn
                  : df.demoToggleShowBtn}
              </span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-outline-subtle bg-surface hover:bg-surface-container text-on-surface-variant font-label text-label-md min-h-[42px] transition-colors duration-state-change"
              >
                <span>{df.viewAllBtn}</span>
              </button>
            )}
          </div>
        </div>

        {/* Ready-to-Load State (No automatic homepage API calls) */}
        {!hasLoadedLive && !isLoading && !apiError && !showDemoSamples && (
          <div
            role="status"
            className="mb-gutter-md md:mb-gutter-lg p-gutter-md rounded-lg bg-surface border border-outline-subtle flex flex-wrap items-center justify-between gap-gutter-sm"
          >
            <div className="flex items-start gap-gutter-sm">
              <MaterialIcon
                name="campaign"
                className="text-[20px] text-primary mt-0.5 shrink-0"
              />
              <div>
                <p className="font-title text-title-md text-on-surface">
                  {df.readyTitle || initialState.statusTitle}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                  {df.readyDetail}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Explicit Demo Sample Preview Notice */}
        {showDemoSamples && !hasLoadedLive && (
          <div
            role="status"
            className="mb-gutter-md md:mb-gutter-lg p-gutter-md rounded-lg bg-warning-container text-on-warning-container flex items-start gap-gutter-sm"
          >
            <MaterialIcon name="info" className="text-[20px] mt-0.5 shrink-0" />
            <p className="font-body text-body-sm">{df.demoActiveNotice}</p>
          </div>
        )}

        {/* Partial Backend Warnings */}
        {hasLoadedLive && liveFeed?.warnings && liveFeed.warnings.length > 0 && (
          <div
            role="status"
            className="mb-gutter-md p-gutter-md rounded-lg bg-warning-container text-on-warning-container flex items-start gap-gutter-sm"
          >
            <MaterialIcon name="warning" className="text-[18px] mt-0.5 shrink-0" />
            <p className="font-body text-body-sm">{liveFeed.warnings.join(' ')}</p>
          </div>
        )}

        {/* Error State with Retry */}
        {apiError && (
          <div
            role="alert"
            className="mb-gutter-md p-gutter-md rounded-lg bg-error-container text-on-error-container flex flex-wrap items-center justify-between gap-gutter-sm"
          >
            <div className="flex items-start gap-gutter-sm">
              <MaterialIcon name="cloud_off" className="text-[18px] mt-0.5 shrink-0" />
              <p className="font-body text-body-sm">{apiError}</p>
            </div>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void handleLoadOrRefreshLive(true)}
              className="px-3.5 py-1.5 rounded bg-surface border border-outline text-on-surface hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change"
            >
              {df.retryBtn}
            </button>
          </div>
        )}

        {/* Filter Controls (Filter loaded items locally without extra API calls) */}
        <div className="flex flex-col gap-gutter-md mb-gutter-lg">
          <div
            className="flex flex-wrap items-center gap-gutter-xs md:gap-gutter-sm"
            role="tablist"
            aria-label={df.categoryAriaLabel}
          >
            {df.tabs.map((tab) => {
              const isActive = selectedCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedCategory(tab.id)}
                  className={`px-3 md:px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors duration-state-change ${
                    isActive
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline-subtle text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-sm md:gap-gutter-md">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleLoadOrRefreshLive(true);
              }}
              className="flex items-center gap-gutter-xs flex-1 max-w-lg"
            >
              <div className="relative flex-1">
                <MaterialIcon
                  name="search"
                  className="text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={df.searchPlaceholder}
                  aria-label={df.searchAriaLabel}
                  className="w-full rounded border border-outline bg-surface pl-9 pr-3 py-2 text-body-sm md:text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none min-h-[42px]"
                />
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="px-3.5 py-2 rounded border border-outline bg-surface hover:bg-surface-container text-on-surface font-label text-label-md min-h-[42px] shrink-0"
              >
                {df.searchLiveBtn}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-gutter-xs">
              <label
                htmlFor="service-updates-portal-filter"
                className="font-label text-label-sm text-on-surface-variant uppercase mr-1"
              >
                {df.portalFilterLabel}
              </label>
              <select
                id="service-updates-portal-filter"
                aria-label={df.portalFilterAriaLabel}
                value={selectedPortal}
                onChange={(e) => setSelectedPortal(e.target.value)}
                className="rounded border border-outline-subtle bg-surface px-2.5 py-2 font-label text-label-md text-on-surface min-h-[40px]"
              >
                {df.portalOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-gutter-xs"
            role="group"
            aria-label={df.sourceFilterAriaLabel}
          >
            <span className="font-label text-label-sm text-on-surface-variant uppercase mr-1">
              {df.sourceFilterLabel}
            </span>
            {df.sourceTypes.map((source) => {
              const isSelected = selectedSourceType === source.id;
              return (
                <button
                  key={source.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedSourceType(source.id)}
                  className={`px-3 py-1.5 rounded border font-label text-label-md transition-colors duration-state-change ${
                    isSelected
                      ? 'bg-secondary border-primary text-on-secondary'
                      : 'bg-surface border-outline-subtle text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {source.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="bg-surface border border-outline-subtle rounded-lg p-gutter-lg mb-gutter-md flex items-center gap-gutter-sm text-on-surface-variant"
          >
            <MaterialIcon name="hourglass_top" className="text-[20px] text-primary animate-pulse" />
            <span className="font-body text-body-md">{df.loadingText}</span>
          </div>
        )}

        {/* Feed Cards or Honest Empty State */}
        {!isLoading && visibleItems.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md md:gap-gutter-lg items-stretch mb-gutter-md">
            {visibleItems.map((item) => (
              <DisruptionCard key={item.id} item={item} />
            ))}
          </div>
        )}

        {!isLoading && (hasLoadedLive || showDemoSamples) && visibleItems.length === 0 && (
          <div className="bg-surface border border-outline-subtle rounded-lg p-gutter-lg md:p-gutter-xl text-center mb-gutter-md">
            <MaterialIcon
              name="campaign"
              className="text-[28px] text-on-surface-variant mb-gutter-sm"
            />
            <h3 className="font-title text-title-md text-on-surface mb-1">
              {selectedCategory === 'announcements' && !searchQuery.trim()
                ? df.emptyAnnouncementsHeading
                : df.emptyDefaultHeading}
            </h3>
            <p className="font-body text-body-sm text-on-surface-variant max-w-lg mx-auto mb-gutter-md">
              {df.emptyBody}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded border border-outline bg-surface hover:bg-surface-subtle text-on-surface font-label text-label-lg transition-colors duration-state-change"
              >
                {df.resetFiltersBtn}
              </button>
            )}
          </div>
        )}

        <p className="font-body text-body-sm text-on-surface-variant">
          {df.noteText}
        </p>
      </div>
    </section>
  );
}
