import { TRANSLATIONS } from '../i18n';
import type { UiLanguage } from '../i18n/types';
import type {
  AboutPillarItem,
  DisruptionCategory,
  DisruptionItem,
  DisruptionSourceType,
  ExampleQueryChip,
  ExploreCategoryItem,
  HowItWorksStep,
  ServiceDiscoveryItem,
} from '../types/portal';

const EN = TRANSLATIONS.en;

export const LANDING_COPY: Record<
  UiLanguage,
  {
    nav: (typeof EN)['nav'];
    hero: (typeof EN)['hero'];
  }
> = {
  en: { nav: TRANSLATIONS.en.nav, hero: TRANSLATIONS.en.hero },
  hi: { nav: TRANSLATIONS.hi.nav, hero: TRANSLATIONS.hi.hero },
  te: { nav: TRANSLATIONS.te.nav, hero: TRANSLATIONS.te.hero },
  as: { nav: TRANSLATIONS.as.nav, hero: TRANSLATIONS.as.hero },
  bn: { nav: TRANSLATIONS.bn.nav, hero: TRANSLATIONS.bn.hero },
  mr: { nav: TRANSLATIONS.mr.nav, hero: TRANSLATIONS.mr.hero },
};

export const HERO_EXAMPLE_CHIPS: ExampleQueryChip[] = EN.hero.chips;

export const GUIDANCE_PREVIEW_SAMPLE = {
  isIllustrativeSample: true as const,
  eyebrow: EN.guidancePreview.eyebrow,
  headingDesktop: EN.guidancePreview.headingDesktop,
  headingMobile: EN.guidancePreview.headingMobile,
  disclaimerDesktop: EN.guidancePreview.disclaimerDesktop,
  disclaimerMobile: EN.guidancePreview.disclaimerMobile,
  detectedBadge: EN.guidancePreview.detectedBadge,
  question: EN.guidancePreview.sampleQuestion,
  understanding: EN.guidancePreview.sampleUnderstanding,
  officialSays: EN.guidancePreview.sampleOfficialSays,
  warning: EN.guidancePreview.sampleWarning,
  steps: EN.guidancePreview.steps,
  sourceCard: EN.guidancePreview.sourceCard,
};

export const SERVICE_DISCOVERY_ITEMS: ServiceDiscoveryItem[] =
  EN.serviceDiscovery.items;

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = EN.howItWorks.steps;

export const DISRUPTION_TABS: { id: DisruptionCategory; label: string }[] =
  EN.disruptionFeed.tabs;

export const DISRUPTION_SOURCE_TYPES: { id: DisruptionSourceType; label: string }[] =
  EN.disruptionFeed.sourceTypes;

export const DISRUPTION_SAMPLES: DisruptionItem[] = EN.disruptionFeed.samples;

export const EXPLORE_SERVICE_CATEGORIES: ExploreCategoryItem[] =
  EN.exploreServices.categories;

export const ABOUT_PILLARS: AboutPillarItem[] = EN.about.pillars;
