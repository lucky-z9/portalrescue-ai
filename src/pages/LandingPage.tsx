import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AboutSection } from '../components/landing/AboutSection';
import { DisruptionFeedSection } from '../components/landing/DisruptionFeedSection';
import { ExploreServicesSection } from '../components/landing/ExploreServicesSection';
import { GuidancePreviewSection } from '../components/landing/GuidancePreviewSection';
import { HeroSection } from '../components/landing/HeroSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { NearbyServicesSection } from '../components/landing/NearbyServicesSection';
import { PortalHealthSection } from '../components/landing/PortalHealthSection';
import { ServiceDiscoverySection } from '../components/landing/ServiceDiscoverySection';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { useTranslation } from '../i18n/LanguageContext';
import { fetchRescuePlan, RescueApiError } from '../services/rescueApi';
import type { DetectedLanguage, InputModality } from '../types/portal';

const SECTION_IDS = ['home', 'services', 'how-it-works', 'portal-health', 'about'];

export function LandingPage() {
  const { t, fontClass } = useTranslation();
  const [heroQuery, setHeroQuery] = useState('');
  const [activeSection, setActiveSection] = useState('home');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const heroInputRef = useRef<HTMLTextAreaElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `${t.common.brandName} — ${t.nav.home}`;
    }
  }, [t.common.brandName, t.nav.home]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible?.target.id) {
          setActiveSection(visible.target.id);
        }
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );

    SECTION_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const handleSubmitQuery = async (
    query: string,
    detectedLang: DetectedLanguage,
    inputMode: InputModality = 'typed'
  ) => {
    setIsSubmitting(true);
    setApiError(null);

    try {
      const rescueResponse = await fetchRescuePlan({
        question: query,
        language: detectedLang,
      });

      navigate(
        `/workspace?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(detectedLang)}`,
        { state: { rescueResponse, inputMode } }
      );
    } catch (err) {
      if (err instanceof RescueApiError) {
        setApiError(
          err.errorKind === 'network' ? t.errors.backendUnreachable : err.message
        );
      } else {
        setApiError(t.errors.unexpectedError);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={`min-h-screen flex flex-col bg-surface ${fontClass}`}>
      <SiteHeader activeSection={activeSection} />

      <main className="flex-1">
        <HeroSection
          query={heroQuery}
          onQueryChange={setHeroQuery}
          onSubmitQuery={handleSubmitQuery}
          isSubmitting={isSubmitting}
          apiError={apiError}
          onClearApiError={() => setApiError(null)}
          inputRef={heroInputRef}
        />

        <GuidancePreviewSection />

        <ServiceDiscoverySection />

        <HowItWorksSection />

        <PortalHealthSection />

        <DisruptionFeedSection />

        <ExploreServicesSection />

        <NearbyServicesSection />

        <AboutSection />
      </main>

      <SiteFooter />
    </div>
  );
}
