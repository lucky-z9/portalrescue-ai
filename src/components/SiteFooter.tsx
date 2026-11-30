import { useTranslation } from '../i18n/LanguageContext';
import { BrandMark } from './BrandMark';

export function SiteFooter() {
  const { t, fontClass } = useTranslation();
  const f = t.footer;
  const nav = t.nav;

  return (
    <footer
      className={`bg-surface-subtle md:bg-surface border-t border-outline-subtle py-8 md:py-12 ${fontClass}`}
    >
      {/* Desktop Footer */}
      <div className="hidden md:block max-w-7xl mx-auto px-gutter-lg">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-xl pb-10 border-b border-outline-subtle">
          <div className="md:col-span-1">
            <div className="flex items-center gap-gutter-sm mb-gutter-sm">
              <BrandMark size={28} />
              <span className="font-title text-title-md text-on-surface">
                {t.common.brandName}
              </span>
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              {f.description}
            </p>
          </div>

          <div>
            <h4 className="font-label text-label-sm text-on-surface uppercase mb-gutter-md">
              {f.navHeading}
            </h4>
            <ul className="flex flex-col gap-gutter-sm text-body-sm text-on-surface-variant">
              <li>
                <a href="#home" className="hover:text-on-surface">
                  {nav.home}
                </a>
              </li>
              <li>
                <a href="#services" className="hover:text-on-surface">
                  {nav.services}
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-on-surface">
                  {nav.howItWorks}
                </a>
              </li>
              <li>
                <a href="#portal-health" className="hover:text-on-surface">
                  {nav.portalHealth}
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-on-surface">
                  {nav.about}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-label text-label-sm text-on-surface uppercase mb-gutter-md">
              {f.categoriesHeading}
            </h4>
            <ul className="flex flex-col gap-gutter-sm text-body-sm text-on-surface-variant">
              {f.categoryItems.map((cat) => (
                <li key={cat}>{cat}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-label text-label-sm text-on-surface uppercase mb-gutter-md">
              {f.safetyHeading}
            </h4>
            <ul className="flex flex-col gap-gutter-sm text-body-sm text-on-surface-variant">
              {f.safetyItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
              <li>
                <a href="#about" className="hover:text-on-surface">
                  {f.aboutContactLink}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-gutter-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-md text-body-sm text-on-surface-variant">
          <p>{f.disclaimer}</p>
          <span className="font-mono text-mono-sm shrink-0">{f.copyright}</span>
        </div>
      </div>

      {/* Mobile Footer */}
      <div className="md:hidden px-gutter-md text-body-sm text-on-surface-variant">
        <p className="font-title text-title-md text-on-surface mb-1">
          {t.common.brandName}
        </p>
        <p className="mb-gutter-md">{f.disclaimer}</p>
        <p className="font-mono text-mono-sm">{f.copyright}</p>
      </div>
    </footer>
  );
}
