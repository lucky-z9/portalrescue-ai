import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/LanguageContext';
import type { DisruptionItem } from '../../types/portal';
import { MaterialIcon } from '../MaterialIcon';

interface DisruptionCardProps {
  item: DisruptionItem;
}

export function DisruptionCard({ item }: DisruptionCardProps) {
  const { t } = useTranslation();
  const df = t.disruptionFeed;

  const badgeText = item.isIllustrativeSample
    ? `${df.sampleBadgePrefix} · ${item.sourceTypeLabel}`
    : item.sourceTypeLabel;

  return (
    <article className="bg-surface border border-outline-subtle rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm mb-gutter-sm">
          <span className="px-2.5 py-0.5 rounded bg-secondary text-on-secondary font-label text-label-sm">
            {badgeText}
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant">
            {item.publicationDate}
          </span>
        </div>

        <h3 className="font-title text-title-md md:text-title-lg text-on-surface mb-1">
          {item.headline}
        </h3>

        <p className="font-body text-body-sm md:text-body-md text-on-surface-variant">
          {item.summary}
        </p>

        <div className="mt-gutter-sm flex flex-wrap items-center gap-x-gutter-md gap-y-1 text-body-sm text-on-surface-variant">
          <span>
            <strong className="font-label text-on-surface">{df.portalLabel}:</strong>{' '}
            {item.portal}
          </span>
          <span>
            <strong className="font-label text-on-surface">{df.sourceLabel}:</strong>{' '}
            {item.sourceName}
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
