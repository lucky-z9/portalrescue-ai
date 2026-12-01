import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/LanguageContext';
import type { DisruptionItem } from '../../types/portal';
import { MaterialIcon } from '../MaterialIcon';

interface DisruptionCardProps {
  item: DisruptionItem;
}

const SOURCE_TYPE_BADGE_CLASSES: Record<DisruptionItem['sourceType'], string> = {
  official_notice: 'bg-success-container text-on-success-container',
  news_report: 'bg-secondary text-on-secondary',
  other_public_source: 'bg-surface-container text-on-surface-variant',
};

export function DisruptionCard({ item }: DisruptionCardProps) {
  const { t } = useTranslation();
  const df = t.disruptionFeed;

  const localizedSourceLabel =
    df.sourceTypes.find((s) => s.id === item.sourceType)?.label ?? item.sourceTypeLabel;

  const badgeText = item.isIllustrativeSample
    ? `${df.sampleBadgePrefix} · ${localizedSourceLabel}`
    : localizedSourceLabel;

  const badgeClass =
    SOURCE_TYPE_BADGE_CLASSES[item.sourceType] ?? 'bg-secondary text-on-secondary';

  const pubDateDisplay = item.publicationDate || df.dateUnavailable;
  const eventDateDisplay = item.eventDate || df.dateUnavailable;

  return (
    <article className="bg-surface border border-outline-subtle rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm mb-gutter-sm">
          <span className={`px-2.5 py-0.5 rounded font-label text-label-sm ${badgeClass}`}>
            {badgeText}
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant">
            {df.publishedDateLabel}: {pubDateDisplay}
          </span>
        </div>

        <div className="flex items-start gap-gutter-sm">
          <div className="flex-1 min-w-0">
            <h3 className="font-title text-title-md md:text-title-lg text-on-surface mb-1">
              {item.headline}
            </h3>
            {item.summary && (
              <p className="font-body text-body-sm md:text-body-md text-on-surface-variant">
                {item.summary}
              </p>
            )}
          </div>
          {item.thumbnailUrl && (
            <img
              src={item.thumbnailUrl}
              alt=""
              loading="lazy"
              className="w-16 h-16 rounded object-cover border border-outline-subtle shrink-0 hidden sm:block"
            />
          )}
        </div>

        <div className="mt-gutter-sm flex flex-wrap items-center gap-x-gutter-md gap-y-1 text-body-sm text-on-surface-variant">
          <span>
            <strong className="font-label text-on-surface">{df.portalLabel}:</strong>{' '}
            {item.portal}
          </span>
          <span>
            <strong className="font-label text-on-surface">{df.sourceLabel}:</strong>{' '}
            {item.sourceName}
          </span>
          <span>
            <strong className="font-label text-on-surface">{df.eventDateLabel}:</strong>{' '}
            <span className="font-mono text-mono-sm">{eventDateDisplay}</span>
          </span>
        </div>
      </div>

      <div className="pt-gutter-sm border-t border-outline-subtle flex flex-wrap items-center justify-between gap-gutter-sm">
        <Link
          to={`/workspace?q=${encodeURIComponent(item.workspaceQuery)}`}
          className="font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
        >
          {df.openInWorkspace}
        </Link>
        <a
          href={item.originalSourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-primary hover:text-primary-hover font-label text-label-lg"
        >
          <span>{df.originalSource}</span>
          <MaterialIcon name="arrow_outward" className="text-[16px]" />
        </a>
      </div>
    </article>
  );
}
