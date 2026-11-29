import { useState } from 'react';
import type { WorkspaceStateContent } from '../../types/portal';
import { MaterialIcon } from '../MaterialIcon';

interface RescueResultCardProps {
  content: WorkspaceStateContent;
  checkedSteps: Record<string, boolean>;
  onToggleStep: (stepId: string) => void;
  isEmptySession: boolean;
  selectedCategoryTitle?: string;
  apiErrorMessage: string | null;
  demoNotice: string;
  onLoadSample: () => void;
  onRetryVerification: () => void;
  onAskFollowUp: () => void;
}

export function RescueResultCard({
  content,
  checkedSteps,
  onToggleStep,
  isEmptySession,
  selectedCategoryTitle,
  apiErrorMessage,
  demoNotice,
  onLoadSample,
  onRetryVerification,
  onAskFollowUp,
}: RescueResultCardProps) {
  const [copied, setCopied] = useState(false);

  if (isEmptySession) {
    return (
      <article className="bg-surface border border-outline-subtle rounded-lg p-gutter-lg md:p-gutter-xl shadow-sm text-center flex flex-col items-center gap-gutter-md">
        <span className="w-12 h-12 rounded-full bg-secondary text-primary inline-flex items-center justify-center">
          <MaterialIcon name="search" className="text-[24px]" />
        </span>
        <div>
          <h2 className="font-headline text-headline-sm text-on-surface mb-1">
            {selectedCategoryTitle
              ? `${selectedCategoryTitle} selected`
              : 'No active problem selected'}
          </h2>
          <p className="font-body text-body-md text-on-surface-variant max-w-md mx-auto">
            {selectedCategoryTitle
              ? 'Click any example question above to submit it in demo mode, or type your own question in the conversation panel.'
              : 'Enter a government portal question in the conversation panel or load the NSP Error 904 demo sample to preview the workspace states.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadSample}
          className="inline-flex items-center gap-gutter-xs px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg transition-colors duration-state-change min-h-[44px]"
        >
          <MaterialIcon name="visibility" className="text-[18px]" />
          <span>Load NSP Error 904 Demo</span>
        </button>
      </article>
    );
  }

  const completedCount = content.checklist.filter(
    (step) => checkedSteps[step.id]
  ).length;

  const handleCopyGuidance = async () => {
    const lines = [
      `PortalRescue AI (${demoNotice}) — ${content.title} [${content.badgeText}]`,
      '',
      content.explanation,
      '',
      ...content.checklist.map((s, idx) => `${idx + 1}. ${s.title}: ${s.description}`),
      '',
      `Warning: ${content.warningText}`,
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

  return (
    <article
      id="rescue-result-card"
      className="bg-surface border border-outline-subtle rounded-lg p-gutter-md md:p-gutter-lg shadow-sm flex flex-col gap-gutter-md md:gap-gutter-lg"
    >
      {/* Header + Verification Status Badge */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm md:gap-gutter-md pb-gutter-sm md:pb-gutter-md border-b border-outline-subtle">
        <div>
          <span className="hidden md:inline font-label text-label-sm text-on-surface-variant uppercase">
            Rescue Plan · {demoNotice}
          </span>
          <h2 className="font-title text-title-lg md:font-headline md:text-headline-md text-on-surface">
            {content.title}
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-gutter-xs px-2.5 md:px-3 py-0.5 md:py-1 rounded-full ${content.badgeClasses}`}
        >
          <MaterialIcon name={content.badgeIcon} className="text-[14px] md:text-[16px]" />
          <span className="font-label text-label-sm">{content.badgeText}</span>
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
            <span className="font-label text-label-lg">
              Contacting backend service...
            </span>
          </div>
          <div className="h-3 w-4/5 rounded bg-surface-container animate-pulse" />
          <div className="h-3 w-3/5 rounded bg-surface-container animate-pulse" />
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
              {apiErrorMessage
                ? 'The backend service could not be reached. Start the FastAPI server and click Retry.'
                : 'Simulated service error preview. Click Retry to test calling the backend.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRetryVerification}
            className="px-3.5 py-2 rounded bg-surface border border-outline text-on-surface hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change"
          >
            Retry
          </button>
        </div>
      )}

      {/* Quick link to NSP sample when custom query is unconfirmed */}
      {content.state === 'unconfirmed' && content.checklist.length === 0 && (
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg transition-colors duration-state-change min-h-[44px]"
          >
            <MaterialIcon name="visibility" className="text-[18px]" />
            <span>Preview NSP Error 904 Demo</span>
          </button>
        </div>
      )}

      {/* Interactive Checklist */}
      {content.checklist.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-gutter-sm">
            <h3 className="font-title text-title-md text-on-surface">
              Recommended steps
            </h3>
            <span className="font-mono text-mono-sm text-primary">
              <span className="md:hidden">
                {completedCount} / {content.checklist.length}
              </span>
              <span className="hidden md:inline">
                {completedCount} / {content.checklist.length} completed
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

      {/* Required Details (Desktop) */}
      <div className="hidden md:block p-gutter-md rounded bg-surface-subtle border border-outline-subtle">
        <h3 className="font-title text-title-md text-on-surface mb-1">
          Required details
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
          <strong className="hidden md:inline">Important warning: </strong>
          {content.warningText}
        </p>
      </div>

      {/* Official Sources */}
      {content.sources.length > 0 && (
        <div className="flex flex-col gap-gutter-sm">
          <h3 className="hidden md:block font-title text-title-md text-on-surface">
            Sample source reference
          </h3>
          {content.sources.map((src) => (
            <div
              key={src.domain}
              className="p-gutter-sm md:p-gutter-md rounded border border-outline-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-1 md:gap-gutter-sm"
            >
              <div>
                <p className="font-title text-title-md text-on-surface">
                  {src.title}
                </p>
                <p className="font-mono text-mono-sm text-on-surface-variant">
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
                <span>Open official source</span>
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
          <span>{copied ? 'Copied' : 'Copy guidance'}</span>
        </button>

        {content.sources[0] && (
          <a
            href={content.sources[0].url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded bg-secondary text-on-secondary hover:bg-surface-container font-label text-label-lg transition-colors duration-state-change"
          >
            <MaterialIcon name="open_in_new" className="text-[18px]" />
            <span>Open official source</span>
          </a>
        )}

        <button
          type="button"
          onClick={onAskFollowUp}
          className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded text-primary hover:bg-primary-container font-label text-label-lg ml-auto transition-colors duration-state-change"
        >
          <MaterialIcon name="reply" className="text-[18px]" />
          <span>Ask a follow-up question</span>
        </button>
      </div>
    </article>
  );
}
