import { useState, type ReactNode } from 'react';
import { useTranslation } from '../../i18n/LanguageContext';
import type { EvidenceItem, WorkspaceStateContent } from '../../types/portal';
import { MaterialIcon } from '../MaterialIcon';

interface RescueResultCardProps {
  content: WorkspaceStateContent;
  checkedSteps: Record<string, boolean>;
  onToggleStep: (stepId: string) => void;
  isEmptySession: boolean;
  selectedCategoryTitle?: string;
  apiErrorMessage: string | null;
  demoNotice: string;
  voicePlayerSlot?: ReactNode;
  onLoadSample: () => void;
  onRetryVerification: () => void;
  onAskFollowUp: () => void;
}

const PREVIEW_CONTENT_CHAR_LIMIT = 420;

export function RescueResultCard({
  content,
  checkedSteps,
  onToggleStep,
  isEmptySession,
  selectedCategoryTitle,
  apiErrorMessage,
  demoNotice,
  voicePlayerSlot,
  onLoadSample,
  onRetryVerification,
  onAskFollowUp,
}: RescueResultCardProps) {
  const { language, t, fontClass } = useTranslation();
  const rc = t.workspace.resultCard;

  const [copied, setCopied] = useState(false);
  const [expandedPages, setExpandedPages] = useState<Record<string, boolean>>({});

  const formatStatusLabel = (status: EvidenceItem['retrieval_status']): string => {
    return rc.extractionStatusLabels[status];
  };

  if (isEmptySession) {
    return (
      <article
        className={`bg-surface border border-outline-subtle rounded-lg p-gutter-lg md:p-gutter-xl shadow-sm text-center flex flex-col items-center gap-gutter-md ${fontClass}`}
      >
        <span className="w-12 h-12 rounded-full bg-secondary text-primary inline-flex items-center justify-center">
          <MaterialIcon name="search" className="text-[24px]" />
        </span>
        <div>
          <h2 className="font-headline text-headline-sm text-on-surface mb-1">
            {selectedCategoryTitle
              ? `${selectedCategoryTitle} — ${rc.emptyHeadingCategorySelected}`
              : rc.emptyHeadingNoActive}
          </h2>
          <p className="font-body text-body-md text-on-surface-variant max-w-md mx-auto">
            {selectedCategoryTitle ? rc.emptySubcopyCategory : rc.emptySubcopyDefault}
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadSample}
          className="inline-flex items-center gap-gutter-xs px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg transition-colors duration-state-change min-h-[44px]"
        >
          <MaterialIcon name="visibility" className="text-[18px]" />
          <span>{rc.loadSampleBtn}</span>
        </button>
      </article>
    );
  }

  const isLiveResult = content.demoMode === false;
  const bundle = content.evidenceBundle ?? null;
  const completedCount = content.checklist.filter(
    (step) => checkedSteps[step.id]
  ).length;

  const localizedBadgeText =
    rc.verificationLabels[content.badgeText] ?? content.badgeText;

  const toggleExpandPage = (url: string) => {
    setExpandedPages((prev) => ({ ...prev, [url]: !prev[url] }));
  };

  const handleCopyGuidance = async () => {
    const evidenceLines: string[] = [];
    if (bundle?.webpage_evidence.length) {
      evidenceLines.push(`${rc.extractedWebpageHeading}:`);
      bundle.webpage_evidence.forEach((page, idx) => {
        evidenceLines.push(
          `${idx + 1}. ${page.page_title || page.official_source_url} (${page.official_source_url}) — ${page.extracted_content}`
        );
      });
    }
    if (bundle?.search_snippets.length) {
      evidenceLines.push('', `${rc.searchSnippetsHeading}:`);
      bundle.search_snippets.forEach((snip, idx) => {
        evidenceLines.push(
          `${idx + 1}. ${snip.page_title || snip.official_source_url} (${snip.official_source_url}) — ${snip.extracted_content}`
        );
      });
    }

    const lines = [
      `${t.common.brandName} (${demoNotice}) — ${content.title} [${localizedBadgeText}]`,
      '',
      content.explanation,
      '',
      ...content.checklist.map((s, idx) => `${idx + 1}. ${s.title}: ${s.description}`),
      ...evidenceLines,
      '',
      `${rc.importantWarningPrefix} ${content.warningText}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
    } catch {
      // Clipboard API may be unavailable in restricted contexts; visual confirmation still updates.
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const displayExplanation =
    content.state === 'error' && apiErrorMessage
      ? apiErrorMessage
      : content.explanation;

  const isLiveNoEvidence =
    isLiveResult &&
    bundle !== null &&
    (bundle.retrieval_status === 'no_search_results' ||
      bundle.retrieval_status === 'insufficient_evidence' ||
      bundle.retrieval_status === 'extraction_failed');

  const showBhashiniTranslationNotice =
    isLiveResult &&
    language !== 'en' &&
    Boolean(
      bundle &&
        (bundle.webpage_evidence.length > 0 || bundle.search_snippets.length > 0)
    );

  return (
    <article
      id="rescue-result-card"
      className={`bg-surface border border-outline-subtle rounded-lg p-gutter-md md:p-gutter-lg shadow-sm flex flex-col gap-gutter-md md:gap-gutter-lg ${fontClass}`}
    >
      {/* Header + Verification Status Badge */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm md:gap-gutter-md pb-gutter-sm md:pb-gutter-md border-b border-outline-subtle">
        <div>
          <span className="hidden md:inline font-label text-label-sm text-on-surface-variant uppercase">
            {content.evidenceOnly ? rc.eyebrowEvidence : rc.eyebrowRescuePlan} ·{' '}
            {demoNotice}
          </span>
          <h2 className="font-title text-title-lg md:font-headline md:text-headline-md text-on-surface">
            {content.title}
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-gutter-xs px-2.5 md:px-3 py-0.5 md:py-1 rounded-full ${content.badgeClasses}`}
        >
          <MaterialIcon name={content.badgeIcon} className="text-[14px] md:text-[16px]" />
          <span className="font-label text-label-sm">{localizedBadgeText}</span>
        </span>
      </div>

      {/* Loading / Processing Skeleton */}
      {content.state === 'processing' && (
        <div
          role="status"
          aria-live="polite"
          className="p-gutter-md rounded bg-surface-subtle border border-outline-subtle flex flex-col gap-gutter-sm"
        >
          <div className="flex items-center gap-gutter-sm text-primary">
            <MaterialIcon name="hourglass_top" className="text-[20px] animate-pulse" />
            <span className="font-label text-label-lg">{rc.processingText}</span>
          </div>
          <div className="h-3 w-4/5 rounded bg-surface-container animate-pulse" />
          <div className="h-3 w-3/5 rounded bg-surface-container animate-pulse" />
        </div>
      )}

      {/* AI Guidance Disabled Notice (Live Evidence-Only Mode) */}
      {content.evidenceOnly && content.aiStatusNotice && (
        <div className="p-gutter-sm md:p-gutter-md rounded bg-secondary text-on-secondary border border-outline-subtle flex items-start gap-gutter-sm">
          <MaterialIcon name="info" className="text-[18px] text-primary mt-0.5 shrink-0" />
          <p className="font-body text-body-sm">{content.aiStatusNotice}</p>
        </div>
      )}

      {/* Voice Output Player (Auto-speaks for voice queries; Listen button for typed queries) */}
      {voicePlayerSlot}

      {/* Pending BHASHINI Notice when displaying raw portal evidence in Indic UI languages */}
      {showBhashiniTranslationNotice && (
        <div className="p-gutter-sm md:p-gutter-md rounded bg-surface-subtle border border-outline-subtle flex items-start gap-gutter-sm">
          <MaterialIcon
            name="translate"
            className="text-[18px] text-primary mt-0.5 shrink-0"
          />
          <div>
            <span className="inline-block font-label text-label-sm text-primary uppercase">
              {t.common.bhashiniPendingBadge}
            </span>
            <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
              {t.common.bhashiniPendingNote}
            </p>
          </div>
        </div>
      )}

      {/* Detected Portal & Error Code Context Pills */}
      {(content.detectedPortal || content.detectedErrorCode || content.evidenceStatus) && (
        <div className="flex flex-wrap items-center gap-gutter-xs">
          {content.detectedPortal && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-subtle border border-outline-subtle font-label text-label-sm text-on-surface">
              <MaterialIcon name="account_balance" className="text-[14px] text-primary" />
              <span>
                {rc.portalPillPrefix}: {content.detectedPortal}
              </span>
            </span>
          )}
          {content.detectedErrorCode && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-subtle border border-outline-subtle font-mono text-mono-sm text-on-surface">
              <span>
                {rc.errorPillPrefix}: {content.detectedErrorCode}
              </span>
            </span>
          )}
          {content.evidenceStatus && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-subtle border border-outline-subtle font-mono text-mono-sm text-on-surface-variant">
              <span>
                {rc.evidencePillPrefix}: {content.evidenceStatus}
              </span>
            </span>
          )}
        </div>
      )}

      {/* Explanation */}
      <div>
        <h3 className="hidden md:block font-title text-title-md text-on-surface mb-1">
          {content.explanationHeading}
        </h3>
        <p className="font-body text-body-md text-on-surface-variant">
          {displayExplanation}
        </p>
      </div>

      {/* Error Recovery Button */}
      {content.state === 'error' && (
        <div className="p-gutter-md rounded bg-error-container text-on-error-container flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-start gap-gutter-sm">
            <MaterialIcon name="cloud_off" className="text-[18px] mt-0.5 shrink-0" />
            <p className="font-body text-body-sm">
              {apiErrorMessage ? rc.errorHelperLive : rc.errorHelperPreview}
            </p>
          </div>
          <button
            type="button"
            onClick={onRetryVerification}
            className="px-3.5 py-2 rounded bg-surface border border-outline text-on-surface hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change"
          >
            {rc.retryBtn}
          </button>
        </div>
      )}

      {/* Insufficient / No Official Evidence Notice in Live Mode (No fake demo data) */}
      {isLiveNoEvidence && bundle && (
        <div className="p-gutter-md rounded bg-surface-subtle border border-outline-subtle flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface">
            {rc.insufficientEvidenceHeading}
          </span>
          <p className="font-body text-body-sm text-on-surface-variant">
            {bundle.status_message}
            {bundle.rejected_unapproved_urls_count > 0
              ? ` (${bundle.rejected_unapproved_urls_count} ${rc.rejectedUrlsNote})`
              : ''}
          </p>
        </div>
      )}

      {/* Quick link to NSP sample only when viewing offline/demo unconfirmed state */}
      {!isLiveResult && content.state === 'unconfirmed' && content.checklist.length === 0 && (
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg transition-colors duration-state-change min-h-[44px]"
          >
            <MaterialIcon name="visibility" className="text-[18px]" />
            <span>{rc.previewDemoBtn}</span>
          </button>
        </div>
      )}

      {/* Interactive Checklist */}
      {content.checklist.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-gutter-sm">
            <h3 className="font-title text-title-md text-on-surface">
              {rc.recommendedStepsHeading}
            </h3>
            <span className="font-mono text-mono-sm text-primary">
              <span className="md:hidden">
                {completedCount} / {content.checklist.length}
              </span>
              <span className="hidden md:inline">
                {completedCount} / {content.checklist.length} {rc.completedSuffix}
              </span>
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {content.checklist.map((step) => {
              const isChecked = Boolean(checkedSteps[step.id]);
              return (
                <label
                  key={step.id}
                  className={`flex items-start gap-gutter-sm p-gutter-sm md:p-gutter-md rounded border cursor-pointer transition-colors duration-state-change ${
                    isChecked
                      ? 'bg-primary-container/40 border-primary'
                      : 'bg-surface-subtle border-outline-subtle hover:border-primary'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleStep(step.id)}
                    className="mt-1 rounded border-outline text-primary focus:ring-primary"
                  />
                  <div>
                    <span className="md:hidden font-body text-body-sm text-on-surface">
                      {step.mobileText}
                    </span>
                    <div className="hidden md:block">
                      <span
                        className={`font-title text-title-md block ${
                          isChecked ? 'line-through text-on-surface-variant' : 'text-on-surface'
                        }`}
                      >
                        {step.title}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {step.description}
                      </span>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Extracted Webpage Content */}
      {isLiveResult && bundle && bundle.webpage_evidence.length > 0 && (
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
            <h3 className="font-title text-title-md text-on-surface">
              {rc.extractedWebpageHeading}
            </h3>
            <span className="font-mono text-mono-sm text-success">
              {bundle.webpage_evidence.length} {rc.pagesExtractedSuffix}
            </span>
          </div>

          {bundle.webpage_evidence.map((page) => {
            const isExpanded = Boolean(expandedPages[page.official_source_url]);
            const rawText = page.extracted_content || '';
            const needsTruncation = rawText.length > PREVIEW_CONTENT_CHAR_LIMIT;
            const visibleText =
              needsTruncation && !isExpanded
                ? `${rawText.slice(0, PREVIEW_CONTENT_CHAR_LIMIT).trimEnd()}...`
                : rawText;

            return (
              <div
                key={`webpage-${page.official_source_url}`}
                className="p-gutter-sm md:p-gutter-md rounded bg-surface-subtle border border-outline-subtle flex flex-col gap-gutter-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-gutter-xs">
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-on-surface break-words">
                      {page.page_title || page.normalized_domain || page.official_source_url}
                    </p>
                    <p className="font-mono text-mono-sm text-on-surface-variant break-all">
                      {page.official_source_url}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-success-container text-on-success-container font-label text-label-sm shrink-0">
                    {formatStatusLabel(page.retrieval_status)}
                  </span>
                </div>

                {page.publication_date && (
                  <p className="font-mono text-mono-sm text-on-surface-variant">
                    {rc.publishedUpdatedLabel}: {page.publication_date}
                  </p>
                )}

                {page.headings.length > 0 && (
                  <p className="font-body text-body-sm text-on-surface">
                    <strong>{rc.headingsLabel}:</strong>{' '}
                    {page.headings.slice(0, 4).join(' · ')}
                  </p>
                )}

                {page.instructions.length > 0 && (
                  <ul className="list-disc pl-5 flex flex-col gap-1 font-body text-body-sm text-on-surface">
                    {page.instructions.slice(0, 5).map((inst, idx) => (
                      <li key={idx}>{inst}</li>
                    ))}
                  </ul>
                )}

                {visibleText && (
                  <p className="font-body text-body-sm text-on-surface-variant whitespace-pre-line">
                    {visibleText}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-1">
                  {needsTruncation && (
                    <button
                      type="button"
                      onClick={() => toggleExpandPage(page.official_source_url)}
                      className="font-label text-label-md text-primary hover:text-primary-hover"
                    >
                      {isExpanded ? rc.showLessBtn : rc.showFullContentBtn}
                    </button>
                  )}
                  <a
                    href={page.official_source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-primary hover:text-primary-hover font-label text-label-md ml-auto"
                  >
                    <span>{rc.openOfficialSourceBtn}</span>
                    <MaterialIcon name="open_in_new" className="text-[15px]" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Search Snippets (Strictly separated from full webpage extractions) */}
      {isLiveResult && bundle && bundle.search_snippets.length > 0 && (
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
            <div>
              <h3 className="font-title text-title-md text-on-surface">
                {rc.searchSnippetsHeading}
              </h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                {rc.snippetsOnlyHint}
              </p>
            </div>
            <span className="font-mono text-mono-sm text-on-surface-variant">
              {bundle.search_snippets.length} {rc.officialResultsSuffix}
            </span>
          </div>

          {bundle.search_snippets.map((snip) => (
            <div
              key={`snippet-${snip.official_source_url}`}
              className="p-gutter-sm md:p-gutter-md rounded border border-outline-subtle bg-surface flex flex-col gap-1"
            >
              <div className="flex flex-wrap items-start justify-between gap-gutter-xs">
                <a
                  href={snip.official_source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-title text-title-md text-primary hover:text-primary-hover break-words"
                >
                  {snip.page_title || snip.normalized_domain || snip.official_source_url}
                </a>
                <span className="px-2 py-0.5 rounded bg-warning-container text-on-warning-container font-label text-label-sm shrink-0">
                  {formatStatusLabel(snip.retrieval_status)}
                </span>
              </div>
              <p className="font-mono text-mono-sm text-on-surface-variant break-all">
                {snip.official_source_url}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                {snip.extracted_content}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Blocked / Failed Official Extractions */}
      {isLiveResult && bundle && bundle.failed_extractions.length > 0 && (
        <div className="flex flex-col gap-gutter-xs p-gutter-sm md:p-gutter-md rounded bg-surface-subtle border border-outline-subtle">
          <h3 className="font-title text-title-md text-on-surface">
            {rc.unavailableExtractionsHeading}
          </h3>
          {bundle.failed_extractions.map((item) => (
            <div
              key={`failed-${item.official_source_url}`}
              className="flex flex-wrap items-start justify-between gap-gutter-xs pt-1 border-t border-outline-subtle first:border-t-0 first:pt-0"
            >
              <div className="min-w-0">
                <p className="font-mono text-mono-sm text-on-surface break-all">
                  {item.official_source_url}
                </p>
                {item.failure_reason && (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {item.failure_reason}
                  </p>
                )}
              </div>
              <span className="px-2 py-0.5 rounded bg-error-container text-on-error-container font-label text-label-sm shrink-0">
                {formatStatusLabel(item.retrieval_status)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Required Details (Desktop) */}
      <div className="hidden md:block p-gutter-md rounded bg-surface-subtle border border-outline-subtle">
        <h3 className="font-title text-title-md text-on-surface mb-1">
          {content.evidenceOnly ? rc.clarificationsHeading : rc.requiredDetailsHeading}
        </h3>
        <p className="font-body text-body-sm text-on-surface-variant">
          {content.requiredDetails}
        </p>
      </div>

      {/* Important Warning */}
      <div className="p-gutter-sm md:p-gutter-md rounded bg-warning-container text-on-warning-container flex items-start gap-gutter-xs md:gap-gutter-sm">
        <MaterialIcon
          name="warning"
          className="text-[16px] md:text-[18px] mt-0.5 shrink-0"
        />
        <p className="font-body text-body-sm">
          <strong className="hidden md:inline">{rc.importantWarningPrefix} </strong>
          {content.warningText}
        </p>
      </div>

      {/* Official Sources Attribution Summary */}
      {content.sources.length > 0 && (
        <div className="flex flex-col gap-gutter-sm">
          <h3 className="hidden md:block font-title text-title-md text-on-surface">
            {isLiveResult ? rc.officialSourcesHeading : rc.sampleSourcesHeading}
          </h3>
          {content.sources.map((src) => (
            <div
              key={src.url}
              className="p-gutter-sm md:p-gutter-md rounded border border-outline-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-1 md:gap-gutter-sm"
            >
              <div className="min-w-0">
                <p className="font-title text-title-md text-on-surface break-words">
                  {src.title}
                </p>
                <p className="font-mono text-mono-sm text-on-surface-variant break-words">
                  <span className="md:hidden">{src.mobileMeta}</span>
                  <span className="hidden md:inline">{src.meta}</span>
                </p>
              </div>
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 sm:mt-0 inline-flex items-center gap-1 text-primary hover:text-primary-hover font-label text-label-lg shrink-0"
              >
                <span>{rc.openOfficialSourceBtn}</span>
                <MaterialIcon name="open_in_new" className="text-[16px]" />
              </a>
            </div>
          ))}
        </div>
      )}

      {/* Action Bar */}
      <div className="hidden md:flex pt-gutter-md border-t border-outline-subtle flex-wrap items-center gap-gutter-sm">
        <button
          type="button"
          onClick={handleCopyGuidance}
          className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded border border-outline bg-surface hover:bg-surface-subtle text-on-surface font-label text-label-lg transition-colors duration-state-change"
        >
          <MaterialIcon
            name={copied ? 'check' : 'content_copy'}
            className="text-[18px]"
          />
          <span>
            {copied
              ? rc.copiedBtn
              : content.evidenceOnly
              ? rc.copyEvidenceBtn
              : rc.copyGuidanceBtn}
          </span>
        </button>

        {content.sources[0] && (
          <a
            href={content.sources[0].url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded bg-secondary text-on-secondary hover:bg-surface-container font-label text-label-lg transition-colors duration-state-change"
          >
            <MaterialIcon name="open_in_new" className="text-[18px]" />
            <span>{rc.openOfficialSourceBtn}</span>
          </a>
        )}

        <button
          type="button"
          onClick={onAskFollowUp}
          className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded text-primary hover:bg-primary-container font-label text-label-lg ml-auto transition-colors duration-state-change"
        >
          <MaterialIcon name="reply" className="text-[18px]" />
          <span>{rc.askFollowUpBtn}</span>
        </button>
      </div>
    </article>
  );
}
