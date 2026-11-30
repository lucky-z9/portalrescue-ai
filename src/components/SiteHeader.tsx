import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../i18n/LanguageContext';
import { BrandMark } from './BrandMark';
import { LanguageSelector } from './LanguageSelector';
import { MaterialIcon } from './MaterialIcon';

interface SiteHeaderProps {
  activeSection?: string;
}

export function SiteHeader({ activeSection = 'home' }: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t, fontClass } = useTranslation();
  const nav = t.nav;

  const navItems = [
    { id: 'home', href: '#home', label: nav.home },
    { id: 'services', href: '#services', label: nav.services },
    { id: 'how-it-works', href: '#how-it-works', label: nav.howItWorks },
    { id: 'portal-health', href: '#portal-health', label: nav.portalHealth },
    { id: 'about', href: '#about', label: nav.about },
  ];

  return (
    <header
      className={`sticky top-0 z-40 bg-surface border-b border-outline-subtle ${fontClass}`}
    >
      {/* Desktop Header */}
      <div className="hidden md:flex max-w-7xl mx-auto px-gutter-lg h-16 items-center justify-between gap-gutter-md">
        <a href="#home" className="flex items-center gap-gutter-sm shrink-0">
          <BrandMark size={32} />
          <span className="font-title text-title-lg text-on-surface">
            {t.common.brandName}
          </span>
        </a>

        <nav
          aria-label={nav.home}
          className="flex items-center gap-5 lg:gap-gutter-lg"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                className={`font-label text-label-md lg:text-label-lg py-5 whitespace-nowrap transition-colors duration-state-change ${
                  isActive
                    ? 'text-primary border-b-2 border-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <LanguageSelector id="desktop-language-selector" />

          <Link
            to="/workspace"
            className="inline-flex items-center justify-center gap-gutter-sm px-4 lg:px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-hover transition-colors duration-state-change whitespace-nowrap"
          >
            <span className="font-label text-label-lg">{nav.getHelp}</span>
          </Link>
        </div>
      </div>

      {/* Mobile Header */}
      <div className="md:hidden">
        <div className="px-gutter-md h-14 flex items-center justify-between gap-gutter-sm">
          <a href="#home" className="flex items-center gap-gutter-xs min-w-0">
            <BrandMark size={26} />
            <span className="font-title text-title-md text-on-surface truncate">
              {t.common.brandName}
            </span>
          </a>

          <div className="flex items-center gap-gutter-xs shrink-0">
            <LanguageSelector compact id="mobile-language-selector" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? nav.closeMenuAria : nav.openMenuAria}
              aria-expanded={mobileMenuOpen}
              className="inline-flex items-center justify-center w-10 h-10 rounded border border-outline-subtle bg-surface text-on-surface"
            >
              <MaterialIcon
                name={mobileMenuOpen ? 'close' : 'menu'}
                className="text-[22px]"
              />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label={nav.home}
            className="border-t border-outline-subtle bg-surface px-gutter-md py-gutter-md flex flex-col gap-gutter-sm"
          >
            {navItems.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`py-2 font-label text-label-lg ${
                  activeSection === item.id ? 'text-primary' : 'text-on-surface'
                }`}
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/workspace"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 inline-flex items-center justify-center px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg min-h-[44px]"
            >
              {nav.getHelp}
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
