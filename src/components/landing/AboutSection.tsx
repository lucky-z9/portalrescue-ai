import { useTranslation } from '../../i18n/LanguageContext';
import { MaterialIcon } from '../MaterialIcon';

export function AboutSection() {
  const { t, fontClass } = useTranslation();
  const ab = t.about;

  return (
    <section
      id="about"
      className={`bg-surface md:bg-surface-subtle px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle ${fontClass}`}
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        {/* Desktop Layout */}
        <div className="hidden md:grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <div className="lg:col-span-5">
            <span className="font-label text-label-sm text-primary uppercase tracking-wider">
              {ab.eyebrow}
            </span>
            <h2 className="font-headline text-headline-lg text-on-surface mt-1 mb-gutter-md">
              {ab.heading}
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant mb-gutter-lg">
              {ab.description}
            </p>
            <div className="p-gutter-md rounded-lg bg-secondary text-on-secondary flex items-start gap-gutter-sm">
              <MaterialIcon
                name="verified_user"
                className="text-[20px] text-primary mt-0.5 shrink-0"
              />
              <p className="font-body text-body-sm">
                <strong>{ab.independenceLabel}</strong> {ab.independenceStatement}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            {ab.pillars.map((pillar) => (
              <div
                key={pillar.id}
                className="bg-surface border border-outline-subtle rounded-lg p-gutter-lg"
              >
                <MaterialIcon
                  name={pillar.icon}
                  className="text-[24px] text-primary mb-gutter-sm"
                />
                <h3 className="font-title text-title-md text-on-surface mb-1">
                  {pillar.title}
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Mobile Layout */}
        <div className="md:hidden">
          <h2 className="font-headline text-headline-lg-mobile text-on-surface mb-gutter-sm">
            {ab.heading}
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant mb-gutter-md">
            {ab.independenceStatement}
          </p>
        </div>
      </div>
    </section>
  );
}
