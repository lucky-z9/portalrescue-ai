import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/LanguageContext';
import { MaterialIcon } from '../MaterialIcon';

export function GuidancePreviewSection() {
  const { t, fontClass } = useTranslation();
  const sample = t.guidancePreview;
  const workspaceUrl = '/workspace';

  return (
    <section
      className={`bg-surface-subtle px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle ${fontClass}`}
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-md md:mb-gutter-xl">
          <div>
            <span className="font-label text-label-sm text-primary uppercase tracking-wider">
              {sample.eyebrow}
            </span>
            <h2 className="md:hidden font-headline text-headline-lg-mobile text-on-surface mt-1 mb-gutter-sm">
              {sample.headingMobile}
            </h2>
            <h2 className="hidden md:block font-headline text-headline-lg text-on-surface mt-1">
              {sample.headingDesktop}
            </h2>
          </div>

          <span className="inline-flex items-center gap-gutter-xs px-2.5 md:px-3 py-1 md:py-1.5 rounded-full bg-secondary text-on-secondary self-start md:self-auto">
            <MaterialIcon
              name="info"
              className="hidden md:inline-block text-[16px] text-primary"
            />
            <span className="md:hidden font-label text-label-sm">
              {sample.disclaimerMobile}
            </span>
            <span className="hidden md:inline font-label text-label-md">
              {sample.disclaimerDesktop}
            </span>
          </span>
        </div>

        {/* Desktop 12-col Preview */}
        <div className="hidden md:grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left: User Question & Understanding */}
          <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
            <article className="bg-surface border border-outline-subtle rounded-lg p-gutter-lg">
              <div className="flex items-center justify-between gap-gutter-sm mb-gutter-sm">
                <span className="font-label text-label-sm text-on-surface-variant uppercase">
                  {sample.userQuestionLabel}
                </span>
                <span className="px-2 py-0.5 rounded bg-secondary text-on-secondary font-label text-label-sm">
                  {sample.detectedBadge}
                </span>
              </div>
              <p className="font-title text-title-lg text-on-surface">
                {sample.sampleQuestion}
              </p>
            </article>

            <article className="bg-surface border border-outline-subtle rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
              <div>
                <h3 className="font-title text-title-md text-on-surface mb-1">
                  {sample.understandingHeading}
                </h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  {sample.sampleUnderstanding}
                </p>
              </div>
              <div className="pt-gutter-md border-t border-outline-subtle">
                <h3 className="font-title text-title-md text-on-surface mb-1">
                  {sample.officialSaysHeading}
                </h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  {sample.sampleOfficialSays}
                </p>
              </div>
              <div className="p-gutter-md rounded bg-warning-container text-on-warning-container flex items-start gap-gutter-sm">
                <MaterialIcon
                  name="warning"
                  className="text-[18px] mt-0.5 shrink-0"
                />
                <p className="font-body text-body-sm">
                  <strong>{sample.importantWarningPrefix}</strong>{' '}
                  {sample.sampleWarning}
                </p>
              </div>
            </article>
          </div>

          {/* Right: Recommended Steps + Official Source Reference Card */}
          <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
            <article className="bg-surface border border-outline-subtle rounded-lg p-gutter-lg shadow-sm">
              <div className="flex items-center justify-between gap-gutter-md pb-gutter-md border-b border-outline-subtle mb-gutter-md">
                <h3 className="font-title text-title-lg text-on-surface">
                  {sample.recommendedStepsHeading}
                </h3>
                <span className="inline-flex items-center gap-gutter-xs px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container">
                  <MaterialIcon name="visibility" className="text-[14px]" />
                  <span className="font-label text-label-sm">
                    {sample.previewBadge}
                  </span>
                </span>
              </div>

              <ol className="flex flex-col gap-gutter-md">
                {sample.steps.map((step) => (
                  <li
                    key={step.number}
                    className="flex items-start gap-gutter-md p-gutter-md rounded bg-surface-subtle border border-outline-subtle"
                  >
                    <span className="w-7 h-7 rounded-full bg-primary text-on-primary font-label text-label-lg inline-flex items-center justify-center shrink-0">
                      {step.number}
                    </span>
                    <div>
                      <p className="font-title text-title-md text-on-surface">
                        {step.title}
                      </p>
                      <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </article>

            <article className="bg-surface border border-outline-subtle rounded-lg p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-primary uppercase">
                  {sample.sourceCard.eyebrow}
                </span>
                <h4 className="font-title text-title-md text-on-surface">
                  {sample.sourceCard.title}
                </h4>
                <div className="flex flex-wrap items-center gap-gutter-md text-on-surface-variant">
                  <span className="font-mono text-mono-sm">
                    {sample.sourceCard.domain}
                  </span>
                  <span className="font-body text-body-sm">
                    {sample.sourceCard.updateNote}
                  </span>
                </div>
              </div>
              <Link
                to={workspaceUrl}
                className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded bg-secondary text-on-secondary hover:bg-surface-container shrink-0 transition-colors duration-state-change"
              >
                <MaterialIcon name="open_in_new" className="text-[18px]" />
                <span className="font-label text-label-lg">
                  {sample.viewOfficialSource}
                </span>
              </Link>
            </article>
          </div>
        </div>

        {/* Mobile Condensed Preview */}
        <div className="md:hidden flex flex-col gap-gutter-md">
          <div className="bg-surface border border-outline-subtle rounded-lg p-gutter-md">
            <span className="font-label text-label-sm text-on-surface-variant uppercase">
              {sample.userQuestionLabel}
            </span>
            <p className="font-title text-title-md text-on-surface mt-1">
              {sample.sampleQuestion}
            </p>
          </div>

          <div className="bg-surface border border-outline-subtle rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md text-on-surface">
                {sample.recommendedStepsMobileHeading}
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                {sample.previewBadge}
              </span>
            </div>
            {sample.steps.map((step) => (
              <p
                key={step.number}
                className="font-body text-body-sm text-on-surface-variant"
              >
                {step.number}. {step.title}.
              </p>
            ))}
            <div className="pt-gutter-sm border-t border-outline-subtle flex items-center justify-between gap-gutter-sm">
              <p className="font-mono text-mono-sm text-on-surface-variant">
                {sample.sourcePrefix}: {sample.sourceCard.domain}
              </p>
              <Link
                to={workspaceUrl}
                className="font-label text-label-md text-primary"
              >
                {sample.openPreview}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
