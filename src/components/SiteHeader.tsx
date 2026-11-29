import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LANDING_COPY } from '../data/landingData';
import type { SiteLanguage } from '../types/portal';
import { BrandMark } from './BrandMark';
import { MaterialIcon } from './MaterialIcon';

interface SiteHeaderProps {
  language: SiteLanguage;
  onLanguageChange: (lang: SiteLanguage) => void;
  activeSection?: string;
}

export function SiteHeader({
  language,
  onLanguageChange,
  activeSection = 'home',
}: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const copy = LANDING_COPY[language].nav;

  const navItems = [
    { id: 'home', href: '#home', label: copy.home },
    { id: 'services', href: '#services', label: copy.services },
    { id: 'how-it-works', href: '#how-it-works', label: copy.howItWorks },
    { id: 'portal-health', href: '#portal-health', label: copy.portalHealth },
    { id: 'about', href: '#about', label: copy.about },
  ];

  const handleToggleMobileLanguage = () => {
    onLanguageChange(language === 'en' ? 'hi' : 'en');
  };

  return (
    <header className="sticky top-0 z-40 bg-surface border-b border-outline-subtle">
      {/* Desktop Header */}
      <div className="hidden md:flex max-w-7xl mx-auto px-gutter-lg h-16 items-center justify-between gap-gutter-lg">
        <a href="#home" className="flex items-center gap-gutter-sm shrink-0">
          <BrandMark size={32} />
          <span className="font-title text-title-lg text-on-surface">
            PortalRescue AI
          </span>
        </a>

        <nav aria-label="Primary Navigation" className="flex items-center gap-gutter-xl">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                className={`font-label text-label-lg py-5 transition-colors duration-state-change ${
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

        <div className="flex items-center gap-gutter-md shrink-0">
          <div
            className="inline-flex items-center rounded border border-outline-subtle bg-surface-subtle p-0.5"
            role="group"
            aria-label="Language selector"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              aria-pressed={language === 'en'}
              className={`px-2.5 py-1 rounded-sm font-label text-label-md transition-colors duration-state-change ${
                language === 'en'
                  ? 'bg-surface text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('hi')}
              aria-pressed={language === 'hi'}
              className={`px-2.5 py-1 rounded-sm font-hi text-label-md transition-colors duration-state-change ${
                language === 'hi'
                  ? 'bg-surface text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              हिंदी
            </button>
          </div>

          <Link
            to="/workspace"
            className="inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-hover transition-colors duration-state-change"
          >
            <span className="font-label text-label-lg">{copy.getHelp}</span>
          </Link>
        </div>
      </div>

      {/* Mobile Header */}
      <div className="md:hidden">
        <div className="px-gutter-md h-14 flex items-center justify-between gap-gutter-sm">
          <a href="#home" className="flex items-center gap-gutter-sm">
            <BrandMark size={28} />
            <span className="font-title text-title-md text-on-surface">
              PortalRescue AI
            </span>
          </a>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={handleToggleMobileLanguage}
              aria-label="Toggle site language between English and Hindi"
              className="px-2.5 py-1.5 rounded border border-outline-subtle bg-surface-subtle font-label text-label-sm text-on-surface min-h-[36px]"
            >
              {language === 'hi' ? 'हिंदी' : 'EN / हिं'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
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
            aria-label="Mobile Navigation"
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
              className="mt-1 inline-flex items-center justify-center px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg"
            >
              {copy.getHelp}
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
