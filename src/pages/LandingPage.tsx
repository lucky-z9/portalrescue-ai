import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AboutSection } from '../components/landing/AboutSection';
import { DisruptionFeedSection } from '../components/landing/DisruptionFeedSection';
import { ExploreServicesSection } from '../components/landing/ExploreServicesSection';
import { GuidancePreviewSection } from '../components/landing/GuidancePreviewSection';
import { HeroSection } from '../components/landing/HeroSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { PortalHealthSection } from '../components/landing/PortalHealthSection';
import { ServiceDiscoverySection } from '../components/landing/ServiceDiscoverySection';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { fetchRescuePlan, RescueApiError } from '../services/rescueApi';
import type { DetectedLanguage, SiteLanguage } from '../types/portal';

const SECTION_IDS = ['home', 'services', 'how-it-works', 'portal-health', 'about'];

export function LandingPage() {
  const [siteLanguage, setSiteLanguage] = useState<SiteLanguage>('en');
  const [heroQuery, setHeroQuery] = useState('');
  const [activeSection, setActiveSection] = useState('home');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const heroInputRef = useRef<HTMLTextAreaElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'PortalRescue AI — Clear Guidance for Public-Service Portals';
  }, []);

  useEffect(() => {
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
    detectedLang: DetectedLanguage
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
        { state: { rescueResponse } }
      );
    } catch (err) {
      if (err instanceof RescueApiError) {
        setApiError(err.message);
      } else {
        setApiError('An unexpected error occurred while contacting the backend.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <SiteHeader
        language={siteLanguage}
        onLanguageChange={setSiteLanguage}
        activeSection={activeSection}
      />

      <main className="flex-1">
        <HeroSection
          language={siteLanguage}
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

        <AboutSection />
      </main>

      <SiteFooter />
    </div>
  );
}
