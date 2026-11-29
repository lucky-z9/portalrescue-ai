import { useCallback, useEffect, useState } from 'react';
import {
  fetchPortalHealth,
  INITIAL_PORTAL_HEALTH_ITEMS,
} from '../../services/portalHealthApi';
import { RescueApiError } from '../../services/rescueApi';
import type { PortalHealthItem, PortalReachabilityStatus } from '../../types/portal';
import { MaterialIcon } from '../MaterialIcon';

const STATUS_BADGE_MAP: Record<
  PortalReachabilityStatus,
  { classes: string; icon: string }
> = {
  Reachable: {
    classes: 'bg-success-container text-on-success-container',
    icon: 'check_circle',
  },
  'Unable to Verify': {
    classes: 'bg-warning-container text-on-warning-container',
    icon: 'help',
  },
  Unreachable: {
    classes: 'bg-error-container text-on-error-container',
    icon: 'cancel',
  },
  'Not Checked': {
    classes: 'bg-surface-container text-on-surface-variant',
    icon: 'schedule',
  },
};

function formatTimestamp(isoString: string | null): string {
  if (!isoString) return 'Not checked yet';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
}

export function PortalHealthSection() {
  const [portals, setPortals] = useState<PortalHealthItem[]>(
    INITIAL_PORTAL_HEALTH_ITEMS
  );
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runHealthCheck = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const data = await fetchPortalHealth(signal);
      setPortals(data.portals);
      setLastRefreshedAt(data.checked_at);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (err instanceof RescueApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to fetch portal reachability status.');
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void runHealthCheck(controller.signal);
    return () => controller.abort();
  }, [runHealthCheck]);

  return (
    <section
      id="portal-health"
      className="bg-surface px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle"
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-md md:mb-gutter-xl">
          <div className="max-w-2xl">
            <span className="hidden md:inline font-label text-label-sm text-primary uppercase tracking-wider">
              Portal Health Monitor
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface md:mt-1 mb-1 md:mb-gutter-sm">
              Government Portal Health Monitor
            </h2>
            <p className="font-body text-body-sm md:text-body-lg text-on-surface-variant">
              Check live HTTP reachability for the four selected official public-service websites.
            </p>
            <p className="font-mono text-mono-sm text-on-surface-variant mt-1">
              Last refreshed:{' '}
              {isLoading ? 'Checking portals...' : formatTimestamp(lastRefreshedAt)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void runHealthCheck()}
            disabled={isLoading}
            aria-busy={isLoading}
            className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded border border-outline bg-surface hover:bg-surface-subtle disabled:opacity-60 text-on-surface font-label text-label-lg self-start md:self-auto min-h-[40px] transition-colors duration-state-change"
          >
            <MaterialIcon
              name="refresh"
              className={`text-[18px] ${isLoading ? 'animate-spin text-primary' : ''}`}
            />
            <span>{isLoading ? 'Checking...' : 'Refresh'}</span>
          </button>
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
              onClick={() => void runHealthCheck()}
              disabled={isLoading}
              className="px-3.5 py-1.5 rounded bg-surface border border-outline text-on-surface hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change"
            >
              Retry
            </button>
          </div>
        )}

        {/* Desktop 4-column Portal Cards */}
        <div className="hidden md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch mb-gutter-lg">
          {portals.map((portal) => {
            const badge = STATUS_BADGE_MAP[portal.status];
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
                      {portal.status}
                    </span>
                    {portal.response_time_ms !== null && (
                      <span className="font-mono text-mono-sm text-on-surface-variant">
                        {portal.response_time_ms} ms
                      </span>
                    )}
                  </div>
                  <h3 className="font-title text-title-md text-on-surface">
                    {portal.name}
                  </h3>
                  <p className="font-mono text-mono-sm text-on-surface-variant mt-0.5">
                    {portal.domain}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant mt-gutter-md">
                    {portal.http_status !== null
                      ? `HTTP ${portal.http_status}`
                      : portal.detail}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant mt-1">
                    Last checked: {formatTimestamp(portal.checked_at)}
                  </p>
                </div>
                <a
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pt-gutter-sm border-t border-outline-subtle inline-flex items-center justify-between text-primary hover:text-primary-hover font-label text-label-lg"
                >
                  <span>Visit Official Website</span>
                  <MaterialIcon name="arrow_outward" className="text-[16px]" />
                </a>
              </article>
            );
          })}
        </div>

        {/* Mobile Compact Rows */}
        <div className="md:hidden flex flex-col gap-gutter-sm mb-gutter-md">
          {portals.map((portal) => {
            const badge = STATUS_BADGE_MAP[portal.status];
            return (
              <a
                key={portal.id}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-gutter-md rounded-lg border border-outline-subtle flex items-center justify-between gap-gutter-sm"
              >
                <div className="min-w-0">
                  <p className="font-title text-title-md text-on-surface">
                    {portal.name}
                  </p>
                  <p className="font-mono text-mono-sm text-on-surface-variant truncate">
                    {portal.domain}
                    {portal.http_status !== null ? ` · HTTP ${portal.http_status}` : ''}
                    {portal.response_time_ms !== null
                      ? ` · ${portal.response_time_ms} ms`
                      : ''}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                    {portal.checked_at
                      ? `Checked: ${formatTimestamp(portal.checked_at)}`
                      : portal.detail}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-label text-label-sm shrink-0 ${badge.classes}`}
                >
                  {portal.status}
                </span>
              </a>
            );
          })}
        </div>

        {/* Required Accessibility Disclaimer */}
        <p className="md:hidden font-body text-body-sm text-on-surface-variant">
          Checks basic website HTTP reachability only—a reachable homepage does not mean all portal services (such as login, e-KYC, or payments) are working.
        </p>
        <div className="hidden md:flex p-gutter-md rounded-lg bg-surface-subtle border border-outline-subtle items-start gap-gutter-sm">
          <MaterialIcon
            name="info"
            className="text-[18px] text-on-surface-variant mt-0.5 shrink-0"
          />
          <p className="font-body text-body-sm text-on-surface-variant">
            <strong>Accessibility note:</strong> This monitor checks basic website HTTP reachability only—a reachable homepage does not guarantee that every individual login, e-KYC, or payment service on a portal is functioning.
          </p>
        </div>
      </div>
    </section>
  );
}
