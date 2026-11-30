import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/LanguageContext';
import { MaterialIcon } from '../MaterialIcon';

export function ExploreServicesSection() {
  const { t, fontClass } = useTranslation();
  const es = t.exploreServices;

  return (
    <section
      className={`bg-surface-subtle md:bg-surface px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle ${fontClass}`}
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        {/* Desktop Heading */}
        <div className="hidden md:block max-w-2xl mb-gutter-xl">
          <span className="font-label text-label-sm text-primary uppercase tracking-wider">
            {es.eyebrow}
          </span>
          <h2 className="font-headline text-headline-lg text-on-surface mt-1">
            {es.headingDesktop}
          </h2>
        </div>

        {/* Mobile Heading */}
        <h3 className="md:hidden font-title text-title-lg text-on-surface mb-gutter-sm">
          {es.headingMobile}
        </h3>

        {/* Desktop 2x2 Cards */}
        <div className="hidden md:grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
          {es.categories.map((category) => (
            <div
              key={category.id}
              className="bg-surface-subtle border border-outline-subtle rounded-lg p-gutter-xl flex flex-col justify-between gap-gutter-md"
            >
              <div>
                <div className="w-11 h-11 rounded bg-surface border border-outline-subtle text-primary inline-flex items-center justify-center mb-gutter-md">
                  <MaterialIcon name={category.icon} className="text-[24px]" />
                </div>
                <h3 className="font-headline text-headline-sm text-on-surface mb-gutter-xs">
                  {category.title}
                </h3>
                <p className="font-body text-body-md text-on-surface-variant mb-gutter-md">
                  {category.description}
                </p>
                <p className="font-body text-body-sm text-on-surface">
                  <strong>{es.relatedLabel}:</strong> {category.relatedText}
                </p>
              </div>
              <Link
                to={`/workspace?q=${encodeURIComponent(category.query)}`}
                className="inline-flex items-center gap-gutter-sm px-4 py-2 rounded bg-surface border border-outline hover:border-primary text-on-surface font-label text-label-lg self-start transition-colors duration-state-change"
              >
                <span>{es.exploreBtn}</span>
                <MaterialIcon name="arrow_forward" className="text-[18px]" />
              </Link>
            </div>
          ))}
        </div>

        {/* Mobile 2x2 Quick Links */}
        <div className="md:hidden grid grid-cols-2 gap-gutter-sm">
          {es.categories.map((category) => (
            <Link
              key={category.id}
              to={`/workspace?q=${encodeURIComponent(category.query)}`}
              className="p-gutter-md rounded-lg bg-surface border border-outline-subtle font-label text-label-lg text-on-surface min-h-[44px] flex items-center"
            >
              {category.mobileTitle}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
