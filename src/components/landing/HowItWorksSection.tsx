import { useTranslation } from '../../i18n/LanguageContext';
import { MaterialIcon } from '../MaterialIcon';

export function HowItWorksSection() {
  const { t, fontClass } = useTranslation();
  const hiw = t.howItWorks;

  return (
    <section
      id="how-it-works"
      className={`bg-surface-subtle px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle ${fontClass}`}
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        <div className="max-w-2xl mb-gutter-md md:mb-gutter-xl">
          <span className="hidden md:inline font-label text-label-sm text-primary uppercase tracking-wider">
            {hiw.eyebrow}
          </span>
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface md:mt-1">
            {hiw.heading}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm md:gap-gutter-lg items-stretch">
          {hiw.steps.map((step) => (
            <div
              key={step.stepNumber}
              className="bg-surface border border-outline-subtle rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-xs md:gap-gutter-md"
            >
              <div className="flex items-center justify-between">
                <span className="hidden md:inline-flex w-10 h-10 rounded bg-primary-container text-on-primary-container items-center justify-center">
                  <MaterialIcon name={step.icon} className="text-[22px]" />
                </span>
                <span className="font-mono text-mono-sm text-primary md:text-on-surface-variant">
                  {step.stepNumber}
                </span>
              </div>
              <h3 className="font-title text-title-md md:text-title-lg text-on-surface">
                {step.title}
              </h3>
              <p className="md:hidden font-body text-body-sm text-on-surface-variant">
                {step.mobileDescription}
              </p>
              <p className="hidden md:block font-body text-body-md text-on-surface-variant">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
