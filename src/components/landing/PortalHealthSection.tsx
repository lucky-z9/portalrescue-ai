import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from '../../i18n/LanguageContext';
import {
  fetchPortalHealth,
  INITIAL_PORTAL_HEALTH_ITEMS,
} from '../../services/portalHealthApi';
import { RescueApiError } from '../../services/rescueApi';
import type {
  PortalHealthItem,
  PortalHealthOverallSummary,
  PortalReachabilityStatus,
  PortalScraperCheckResult,
} from '../../types/portal';
import { MaterialIcon } from '../MaterialIcon';

const STATUS_BADGE_MAP: Record<
  PortalReachabilityStatus,
  { classes: string; icon: string }
> = {
  reachable: {
    classes: 'bg-success-container text-on-success-container',
    icon: 'check_circle',
  },
  responding_with_error: {
    classes: 'bg-error-container text-on-error-container',
    icon: 'error',
  },
  unable_to_verify: {
    classes: 'bg-warning-container text-on-warning-container',
    icon: 'help',
  },
  timed_out: {
    classes: 'bg-warning-container text-on-warning-container',
    icon: 'schedule',
  },
  unreachable: {
    classes: 'bg-error-container text-on-error-container',
    icon: 'cancel',
  },
  not_checked: {
    classes: 'bg-surface-container text-on-surface-variant',
    icon: 'hourglass_empty',
  },
};

function formatTimestamp(
  isoString: string | null,
  notCheckedYetLabel: string,
  locale: string
): string {
  if (!isoString) return notCheckedYetLabel;
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(locale, {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
}

function getLocalizedPortalName(
  portal: PortalHealthItem,
  portalNames: Record<string, string>
): string {
  return portalNames[portal.id] ?? portal.name;
}

function deriveSummary(
  portals: PortalHealthItem[],
  overallSummary?: PortalHealthOverallSummary | null
): PortalHealthOverallSummary {
  if (overallSummary) {
    return overallSummary;
  }
  return {
    total_portals: portals.length,
    reachable_count: portals.filter((p) => p.status === 'reachable').length,
    responding_with_error_count: portals.filter(
      (p) => p.status === 'responding_with_error'
    ).length,
    unable_to_verify_count: portals.filter((p) => p.status === 'unable_to_verify')
      .length,
    timed_out_count: portals.filter((p) => p.status === 'timed_out').length,
    unreachable_count: portals.filter((p) => p.status === 'unreachable').length,
    direct_reachable_count: portals.filter(
      (p) => (p.direct_check?.status ?? p.status) === 'reachable'
    ).length,
    scraper_usable_count: portals.filter(
      (p) => Boolean(p.scraper_check?.usable_content)
    ).length,
  };
}

function formatDirectCheckText(
  portal: PortalHealthItem,
  statusLabels: Record<PortalReachabilityStatus, string>,
  httpPrefix: string,
  msUnit: string,
  pendingLabel: string
): string {
  if (!portal.direct_check) {
    if (!portal.checked_at) return pendingLabel;
    const base = statusLabels[portal.status] ?? portal.status;
    return portal.http_status !== null ? `${base} (${httpPrefix} ${portal.http_status})` : base;
  }
  const direct = portal.direct_check;
  const label = statusLabels[direct.status] ?? direct.status;
  const parts = [label];
  if (direct.http_status !== null) {
    parts.push(`${httpPrefix} ${direct.http_status}`);
  }
  if (direct.response_time_ms !== null) {
    parts.push(`${direct.response_time_ms} ${msUnit}`);
  }
  return parts.join(' · ');
}

function formatScraperCheckText(
  scraper: PortalScraperCheckResult | null | undefined,
  scraperStatusLabels: Record<PortalScraperCheckResult['status'], string>,
  httpPrefix: string,
  msUnit: string,
  pendingLabel: string
): string {
  if (!scraper) {
    return pendingLabel;
  }
  const label = scraperStatusLabels[scraper.status] ?? scraper.status;
  const parts = [label];
  // Never display Scrapingdog HTTP status as origin status unless explicit origin metadata exists.
  if (scraper.origin_http_status !== null) {
    parts.push(`${httpPrefix} ${scraper.origin_http_status}`);
  }
  if (scraper.response_time_ms !== null) {
    parts.push(`${scraper.response_time_ms} ${msUnit}`);
  }
  return parts.join(' · ');
}

export interface PortalHealthSectionViewProps {
  portals: PortalHealthItem[];
  overallSummary?: PortalHealthOverallSummary | null;
  lastRefreshedAt: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  onRefresh: () => void;
}

export function PortalHealthSectionView({
  portals,
  overallSummary,
  lastRefreshedAt,
  isLoading,
  errorMessage,
  onRefresh,
}: PortalHealthSectionViewProps) {
  const { language, t, fontClass } = useTranslation();
  const ph = t.portalHealth;
  const summary = deriveSummary(portals, overallSummary);
  const allUnchecked =
    !lastRefreshedAt && portals.every((portal) => portal.status === 'not_checked');

  const overallBanner = allUnchecked
    ? {
        label: ph.overallCheckingLabel,
        classes: 'bg-surface-subtle text-on-surface border-outline-subtle',
        icon: 'hourglass_empty',
      }
    : summary.reachable_count === summary.total_portals && summary.total_portals > 0
    ? {
        label: ph.overallHealthyLabel,
        classes: 'bg-success-container text-on-success-container border-outline-subtle',
        icon: 'check_circle',
      }
    : summary.reachable_count === 0
    ? {
        label: ph.overallDegradedLabel,
        classes: 'bg-error-container text-on-error-container border-outline-subtle',
        icon: 'error',
      }
    : {
        label: ph.overallPartialLabel,
        classes: 'bg-warning-container text-on-warning-container border-outline-subtle',
        icon: 'warning',
      };

  return (
    <section
      id="portal-health"
      className={`bg-surface px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle ${fontClass}`}
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-md md:mb-gutter-lg">
          <div className="max-w-2xl">
            <span className="hidden md:inline font-label text-label-sm text-primary uppercase tracking-wider">
              {ph.eyebrow}
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface md:mt-1 mb-1 md:mb-gutter-sm">
              {ph.heading}
            </h2>
            <p className="font-body text-body-sm md:text-body-lg text-on-surface-variant">
              {ph.subcopy}
            </p>
            <p className="font-mono text-mono-sm text-on-surface-variant mt-1">
              {ph.lastRefreshedLabel}:{' '}
              {isLoading
                ? ph.checkingPortals
                : formatTimestamp(lastRefreshedAt, ph.notCheckedYet, language)}
            </p>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-busy={isLoading}
            className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded border border-outline bg-surface hover:bg-surface-subtle disabled:opacity-60 text-on-surface font-label text-label-lg self-start md:self-auto min-h-[40px] transition-colors duration-state-change"
          >
            <MaterialIcon
              name="refresh"
              className={`text-[18px] ${isLoading ? 'animate-spin text-primary' : ''}`}
            />
            <span>{isLoading ? ph.checkingBtn : ph.refreshBtn}</span>
          </button>
        </div>

        {/* Overall Health Status Summary */}
        <div
          className={`mb-gutter-md p-gutter-md rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm ${overallBanner.classes}`}
        >
          <div className="flex items-center gap-gutter-sm">
            <MaterialIcon name={overallBanner.icon} className="text-[18px] shrink-0" />
            <span className="font-title text-title-sm">{overallBanner.label}</span>
          </div>
          <p className="font-mono text-mono-sm">
            {ph.verifiedSummaryLabel}: {summary.reachable_count}/{summary.total_portals} ·{' '}
            {ph.directCheckLabel}: {summary.direct_reachable_count}/{summary.total_portals} ·{' '}
            {ph.scraperCheckLabel}: {summary.scraper_usable_count}/{summary.total_portals}
          </p>
        </div>

        {/* Frontend Error State */}
        {errorMessage && (
          <div
            role="alert"
            className="mb-gutter-md p-gutter-md rounded-lg bg-error-container text-on-error-container flex flex-wrap items-center justify-between gap-gutter-sm"
          >
            <div className="flex items-start gap-gutter-sm">
              <MaterialIcon name="cloud_off" className="text-[18px] mt-0.5 shrink-0" />
              <p className="font-body text-body-sm">{errorMessage}</p>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="px-3.5 py-1.5 rounded bg-surface border border-outline text-on-surface hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change"
            >
              {ph.retryBtn}
            </button>
          </div>
        )}

        {/* Desktop 3x2 grid for 6 Portal Cards */}
        <div className="hidden md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch mb-gutter-lg">
          {portals.map((portal) => {
            const badge = STATUS_BADGE_MAP[portal.status] ?? STATUS_BADGE_MAP.not_checked;
            const localizedStatus = ph.statusLabels[portal.status] ?? portal.status;
            const localizedName = getLocalizedPortalName(portal, ph.portalNames);
            const directSummary = formatDirectCheckText(
              portal,
              ph.statusLabels,
              t.common.httpPrefix,
              t.common.msUnit,
              ph.pendingLabel
            );
            const scraperSummary = formatScraperCheckText(
              portal.scraper_check,
              ph.scraperStatusLabels,
              t.common.httpPrefix,
              t.common.msUnit,
              ph.pendingLabel
            );

            return (
              <article
                key={portal.id}
                className="h-full bg-surface border border-outline-subtle rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-gutter-sm mb-gutter-sm">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm ${badge.classes}`}
                    >
                      <MaterialIcon name={badge.icon} className="text-[14px]" />
                      {localizedStatus}
                    </span>
                    {portal.response_time_ms !== null && (
                      <span className="font-mono text-mono-sm text-on-surface-variant">
                        {portal.response_time_ms} {t.common.msUnit}
                      </span>
                    )}
                  </div>
                  <h3 className="font-title text-title-md text-on-surface">
                    {localizedName}
                  </h3>
                  <p className="font-mono text-mono-sm text-on-surface-variant mt-0.5">
                    {portal.domain}
                  </p>
                  <div className="mt-gutter-md pt-gutter-sm border-t border-outline-subtle space-y-1">
                    <p className="font-body text-body-sm text-on-surface-variant">
                      <span className="font-label text-on-surface">{ph.directCheckLabel}:</span>{' '}
                      {directSummary}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      <span className="font-label text-on-surface">{ph.scraperCheckLabel}:</span>{' '}
                      {scraperSummary}
                    </p>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant mt-gutter-sm">
                    {ph.lastCheckedLabel}:{' '}
                    {formatTimestamp(portal.checked_at, ph.notCheckedYet, language)}
                  </p>
                </div>
                <a
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pt-gutter-sm border-t border-outline-subtle inline-flex items-center justify-between text-primary hover:text-primary-hover font-label text-label-lg"
                >
                  <span>{t.common.visitOfficialWebsite}</span>
                  <MaterialIcon name="arrow_outward" className="text-[16px]" />
                </a>
              </article>
            );
          })}
        </div>

        {/* Mobile Compact Rows */}
        <div className="md:hidden flex flex-col gap-gutter-sm mb-gutter-md">
          {portals.map((portal) => {
            const badge = STATUS_BADGE_MAP[portal.status] ?? STATUS_BADGE_MAP.not_checked;
            const localizedStatus = ph.statusLabels[portal.status] ?? portal.status;
            const localizedName = getLocalizedPortalName(portal, ph.portalNames);
            const directSummary = formatDirectCheckText(
              portal,
              ph.statusLabels,
              t.common.httpPrefix,
              t.common.msUnit,
              ph.pendingLabel
            );
            const scraperSummary = formatScraperCheckText(
              portal.scraper_check,
              ph.scraperStatusLabels,
              t.common.httpPrefix,
              t.common.msUnit,
              ph.pendingLabel
            );

            return (
              <a
                key={portal.id}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-gutter-md rounded-lg border border-outline-subtle flex items-start justify-between gap-gutter-sm"
              >
                <div className="min-w-0">
                  <p className="font-title text-title-md text-on-surface">
                    {localizedName}
                  </p>
                  <p className="font-mono text-mono-sm text-on-surface-variant truncate">
                    {portal.domain}
                    {portal.response_time_ms !== null
                      ? ` · ${portal.response_time_ms} ${t.common.msUnit}`
                      : ''}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant mt-1">
                    {ph.directCheckLabel}: {directSummary}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {ph.scraperCheckLabel}: {scraperSummary}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                    {portal.checked_at
                      ? `${ph.checkedPrefix}: ${formatTimestamp(portal.checked_at, ph.notCheckedYet, language)}`
                      : ph.defaultDetail}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-label text-label-sm shrink-0 ${badge.classes}`}
                >
                  {localizedStatus}
                </span>
              </a>
            );
          })}
        </div>

        {/* Required Accessibility Disclaimer */}
        <p className="md:hidden font-body text-body-sm text-on-surface-variant">
          {ph.accessibilityNoteMobile}
        </p>
        <div className="hidden md:flex p-gutter-md rounded-lg bg-surface-subtle border border-outline-subtle items-start gap-gutter-sm">
          <MaterialIcon
            name="info"
            className="text-[18px] text-on-surface-variant mt-0.5 shrink-0"
          />
          <p className="font-body text-body-sm text-on-surface-variant">
            <strong>{ph.accessibilityLabel}</strong> {ph.accessibilityNoteDesktop}
          </p>
        </div>
      </div>
    </section>
  );
}

export function PortalHealthSection() {
  const { t } = useTranslation();
  const [portals, setPortals] = useState<PortalHealthItem[]>(
    INITIAL_PORTAL_HEALTH_ITEMS
  );
  const [overallSummary, setOverallSummary] =
    useState<PortalHealthOverallSummary | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorKind, setErrorKind] = useState<'none' | 'network' | 'status'>('none');
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const runHealthCheck = useCallback(
    async (signal?: AbortSignal, refresh = false) => {
      setIsLoading(true);
      setErrorKind('none');
      setErrorStatus(null);

      try {
        const data = await fetchPortalHealth(signal, refresh);
        setPortals(data.portals);
        setOverallSummary(data.overall_summary ?? null);
        setLastRefreshedAt(data.checked_at);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof RescueApiError && err.statusCode) {
          setErrorKind('status');
          setErrorStatus(err.statusCode);
        } else {
          setErrorKind('network');
        }
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void runHealthCheck(controller.signal, false);
    return () => controller.abort();
  }, [runHealthCheck]);

  const errorMessage =
    errorKind === 'network'
      ? t.errors.portalHealthUnreachable
      : errorKind === 'status'
      ? `${t.errors.portalHealthStatusPrefix} ${errorStatus ?? ''}.`.trim()
      : null;

  return (
    <PortalHealthSectionView
      portals={portals}
      overallSummary={overallSummary}
      lastRefreshedAt={lastRefreshedAt}
      isLoading={isLoading}
      errorMessage={errorMessage}
      onRefresh={() => void runHealthCheck(undefined, true)}
    />
  );
}
