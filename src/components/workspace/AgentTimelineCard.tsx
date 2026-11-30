import { useTranslation } from '../../i18n/LanguageContext';
import type { AgentTimelineStep, TimelineStepStatus } from '../../types/portal';
import { MaterialIcon } from '../MaterialIcon';

interface AgentTimelineCardProps {
  steps: AgentTimelineStep[];
  timestampLabel: string;
  isCustomUnconnectedQuery: boolean;
  isLiveMode?: boolean;
}

const STEP_ICON_MAP: Record<
  TimelineStepStatus,
  { icon: string; colorClass: string }
> = {
  done: { icon: 'check_circle', colorClass: 'text-success' },
  active: { icon: 'hourglass_top', colorClass: 'text-primary' },
  pending: { icon: 'radio_button_unchecked', colorClass: 'text-on-surface-variant' },
  error: { icon: 'error', colorClass: 'text-error' },
};

export function AgentTimelineCard({
  steps,
  timestampLabel,
  isCustomUnconnectedQuery,
  isLiveMode = false,
}: AgentTimelineCardProps) {
  const { t, fontClass } = useTranslation();
  const tl = t.workspace.timeline;
  const completedCount = steps.filter((s) => s.status === 'done').length;

  return (
    <>
      {/* Desktop Timeline Card */}
      <article
        className={`hidden md:block bg-surface border border-outline-subtle rounded-lg p-gutter-lg ${fontClass}`}
      >
        <div className="flex items-center justify-between gap-gutter-md mb-gutter-md">
          <h2 className="font-title text-title-lg text-on-surface">
            {tl.heading}
          </h2>
          <span className="font-mono text-mono-sm text-on-surface-variant">
            {timestampLabel}
          </span>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
          {steps.map((step) => {
            const iconMeta = STEP_ICON_MAP[step.status];
            return (
              <li
                key={step.id}
                className="flex items-start gap-gutter-sm p-gutter-sm rounded bg-surface-subtle border border-outline-subtle"
              >
                <MaterialIcon
                  name={iconMeta.icon}
                  className={`text-[18px] mt-0.5 shrink-0 ${iconMeta.colorClass}`}
                />
                <div className="min-w-0">
                  <p className="font-label text-label-lg text-on-surface">
                    {step.title}
                  </p>
                  <p
                    className={`text-on-surface-variant break-words ${
                      step.isMonoDetail
                        ? 'font-mono text-mono-sm'
                        : 'font-body text-body-sm'
                    }`}
                  >
                    {step.detail}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </article>

      {/* Mobile Compact Collapsible Summary */}
      <details
        className={`md:hidden bg-surface border border-outline-subtle rounded-lg p-gutter-md ${fontClass}`}
      >
        <summary className="flex items-center justify-between cursor-pointer font-label text-label-lg text-on-surface list-none">
          <span className="inline-flex items-center gap-gutter-xs">
            <MaterialIcon
              name={isLiveMode ? 'check_circle' : isCustomUnconnectedQuery ? 'info' : 'check_circle'}
              className={`text-[18px] ${
                isLiveMode ? 'text-primary' : isCustomUnconnectedQuery ? 'text-warning' : 'text-success'
              }`}
            />
            <span>
              {isLiveMode
                ? `${completedCount} ${tl.mobileLiveStepsSuffix} (${timestampLabel})`
                : isCustomUnconnectedQuery
                ? tl.mobileDemoUnconnected
                : `${completedCount} ${tl.mobileLiveStepsSuffix} (${timestampLabel})`}
            </span>
          </span>
          <MaterialIcon
            name="expand_more"
            className="text-[18px] text-on-surface-variant"
          />
        </summary>
        <ul className="mt-gutter-sm pt-gutter-sm border-t border-outline-subtle flex flex-col gap-1 text-body-sm text-on-surface-variant">
          {isLiveMode || isCustomUnconnectedQuery
            ? steps.map((s) => (
                <li key={s.id}>
                  • {s.title}: {s.detail}
                </li>
              ))
            : tl.mobileDemoSummaryLines.map((line) => (
                <li key={line}>• {line}</li>
              ))}
        </ul>
      </details>
    </>
  );
}
