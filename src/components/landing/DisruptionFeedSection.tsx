import { useMemo, useState } from 'react';
import { useTranslation } from '../../i18n/LanguageContext';
import {
  fetchDisruptionFeedState,
  filterDisruptionItems,
} from '../../services/disruptionFeedService';
import type { DisruptionCategory, DisruptionSourceType } from '../../types/portal';
import { MaterialIcon } from '../MaterialIcon';
import { DisruptionCard } from './DisruptionCard';

export function DisruptionFeedSection() {
  const { t, fontClass } = useTranslation();
  const df = t.disruptionFeed;

  const [selectedCategory, setSelectedCategory] = useState<DisruptionCategory>('all');
  const [selectedSourceType, setSelectedSourceType] =
    useState<DisruptionSourceType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const feedState = useMemo(
    () =>
      fetchDisruptionFeedState({
        category: selectedCategory,
        sourceType: selectedSourceType,
        query: searchQuery,
        includeGoogleNews: true,
      }),
    [selectedCategory, selectedSourceType, searchQuery]
  );

  const sourceItems = feedState.liveConnected ? feedState.items : df.samples;

  const visibleItems = useMemo(
    () =>
      filterDisruptionItems(sourceItems, {
        category: selectedCategory,
        sourceType: selectedSourceType,
        searchQuery,
      }),
    [sourceItems, selectedCategory, selectedSourceType, searchQuery]
  );

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedSourceType !== 'all' ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSelectedSourceType('all');
    setSearchQuery('');
  };

  return (
    <section
      className={`bg-surface-subtle px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle ${fontClass}`}
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        {/* Section Heading */}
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
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-gutter-sm px-4 py-2 rounded border border-outline bg-surface hover:bg-surface-container text-on-surface font-label text-label-lg self-start md:self-auto transition-colors duration-state-change"
          >
            <span>{df.viewAllBtn}</span>
          </button>
        </div>

        {/* Clear Disconnected Notice */}
        {!feedState.liveConnected && (
          <div
            role="status"
            className="mb-gutter-md md:mb-gutter-lg p-gutter-md rounded-lg bg-surface border border-outline-subtle flex items-start gap-gutter-sm"
          >
            <MaterialIcon
              name="cloud_off"
              className="text-[20px] text-primary mt-0.5 shrink-0"
            />
            <div>
              <p className="font-title text-title-md text-on-surface">
                {df.notConnectedTitle}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                {df.notConnectedDetail} {df.sampleBannerContinuation}
              </p>
            </div>
          </div>
        )}

        {/* Filter Controls */}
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
            <div className="relative flex-1 max-w-md">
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
        </div>

        {/* Feed Cards or Empty State */}
        {visibleItems.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md md:gap-gutter-lg items-stretch mb-gutter-md">
            {visibleItems.map((item) => (
              <DisruptionCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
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
