import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const LANGUAGES = ['en', 'hi', 'te', 'as', 'bn', 'mr'];

function decodeHtml(html) {
  return html
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function collectLeafPaths(obj, prefix = '') {
  const entries = [];
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      entries.push(...collectLeafPaths(item, `${prefix}[${idx}]`));
    });
    return entries;
  }
  if (obj && typeof obj === 'object') {
    for (const key of Object.keys(obj).sort()) {
      const next = prefix ? `${prefix}.${key}` : key;
      entries.push(...collectLeafPaths(obj[key], next));
    }
    return entries;
  }
  entries.push([prefix, obj]);
  return entries;
}

test('Multilingual dictionaries and full-page rendering across 6 languages', async (t) => {
  const vite = await createServer({
    server: { middlewareMode: true, watch: null },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    resolve: {
      alias: {
        'react-router-dom': path.resolve('node_modules/react-router-dom/dist/index.mjs'),
        'react-router': path.resolve('node_modules/react-router/dist/development/index.mjs'),
      },
    },
    ssr: {
      external: ['react', 'react-dom'],
      noExternal: ['react-router-dom', 'react-router'],
    },
  });

  try {
    const i18nMod = await vite.ssrLoadModule('/src/i18n/index.ts');
    const langCtxMod = await vite.ssrLoadModule('/src/i18n/LanguageContext.tsx');
    const { MemoryRouter } = await vite.ssrLoadModule('react-router-dom');
    const landingMod = await vite.ssrLoadModule('/src/pages/LandingPage.tsx');
    const workspaceMod = await vite.ssrLoadModule('/src/pages/RescueWorkspacePage.tsx');
    const resultCardMod = await vite.ssrLoadModule(
      '/src/components/workspace/RescueResultCard.tsx'
    );

    await t.test('All 6 dictionaries exist, have identical shape, and contain non-empty strings', () => {
      assert.deepEqual([...i18nMod.SUPPORTED_LANGUAGES], LANGUAGES);
      const enLeaves = collectLeafPaths(i18nMod.TRANSLATIONS.en);
      const enKeyList = enLeaves.map(([k]) => k);

      for (const lang of LANGUAGES) {
        const dict = i18nMod.TRANSLATIONS[lang];
        assert.ok(dict, `Missing dictionary for ${lang}`);
        assert.equal(dict.code, lang);

        const leaves = collectLeafPaths(dict);
        const keyList = leaves.map(([k]) => k);
        assert.deepEqual(
          keyList,
          enKeyList,
          `Dictionary structure mismatch for language: ${lang}`
        );

        for (const [path, val] of leaves) {
          if (typeof val === 'string') {
            assert.ok(
              val.trim().length > 0,
              `Empty translation string at ${lang}.${path}`
            );
          }
        }
      }
    });

    await t.test('Preserves URLs, error codes, scheme names, and BHASHINI pending indicator', () => {
      for (const lang of LANGUAGES) {
        const dict = i18nMod.TRANSLATIONS[lang];
        assert.equal(dict.guidancePreview.sourceCard.domain, 'scholarships.gov.in');
        assert.match(dict.common.bhashiniPendingBadge, /BHASHINI/);
        assert.match(dict.common.bhashiniPendingNote, /BHASHINI/);
        assert.match(dict.guidancePreview.sampleQuestion, /904/);
        assert.ok(dict.hero.chips.some((c) => c.query.includes('904')));
        assert.ok(dict.hero.chips.some((c) => c.query.includes('PM-KISAN')));
        assert.equal(dict.disruptionFeed.samples[0].originalSourceUrl, 'https://scholarships.gov.in/');
        assert.equal(dict.disruptionFeed.samples[1].originalSourceUrl, 'https://pfms.nic.in/');
        assert.equal(dict.disruptionFeed.samples[2].originalSourceUrl, 'https://services.india.gov.in/');
        assert.equal(dict.disruptionFeed.samples[3].originalSourceUrl, 'https://pmkisan.gov.in/');
      }
    });

    await t.test('Non-English dictionaries fully translate major UI sections', () => {
      const en = i18nMod.TRANSLATIONS.en;
      for (const lang of LANGUAGES.filter((l) => l !== 'en')) {
        const dict = i18nMod.TRANSLATIONS[lang];
        assert.notEqual(dict.nav.home, en.nav.home);
        assert.notEqual(dict.nav.services, en.nav.services);
        assert.notEqual(dict.hero.heading, en.hero.heading);
        assert.notEqual(dict.hero.submitBtn, en.hero.submitBtn);
        assert.notEqual(dict.serviceDiscovery.heading, en.serviceDiscovery.heading);
        assert.notEqual(dict.howItWorks.heading, en.howItWorks.heading);
        assert.notEqual(dict.portalHealth.heading, en.portalHealth.heading);
        assert.notEqual(dict.disruptionFeed.heading, en.disruptionFeed.heading);
        assert.notEqual(dict.nearbyServices.heading, en.nearbyServices.heading);
        assert.notEqual(dict.about.heading, en.about.heading);
        assert.notEqual(dict.footer.disclaimer, en.footer.disclaimer);
        assert.notEqual(dict.workspace.header.title, en.workspace.header.title);
        assert.notEqual(dict.workspace.conversation.heading, en.workspace.conversation.heading);
        assert.notEqual(dict.workspace.resultCard.extractedWebpageHeading, en.workspace.resultCard.extractedWebpageHeading);
      }
    });

    await t.test('Changing language updates rendered LandingPage HTML immediately', () => {
      const renderedByLang = {};
      for (const lang of LANGUAGES) {
        const dict = i18nMod.TRANSLATIONS[lang];
        const html = renderToStaticMarkup(
          React.createElement(
            langCtxMod.LanguageProvider,
            { initialLanguage: lang },
            React.createElement(
              MemoryRouter,
              { initialEntries: ['/'] },
              React.createElement(landingMod.LandingPage)
            )
          )
        );
        renderedByLang[lang] = html;

        assert.ok(html.includes(dict.hero.heading), `LandingPage missing hero.heading for ${lang}`);
        assert.ok(html.includes(dict.serviceDiscovery.heading), `LandingPage missing serviceDiscovery for ${lang}`);
        assert.ok(html.includes(dict.howItWorks.heading), `LandingPage missing howItWorks for ${lang}`);
        assert.ok(html.includes(dict.portalHealth.heading), `LandingPage missing portalHealth for ${lang}`);
        assert.ok(html.includes(dict.disruptionFeed.heading), `LandingPage missing disruptionFeed for ${lang}`);
        assert.ok(html.includes(dict.nearbyServices.heading), `LandingPage missing nearbyServices for ${lang}`);
        assert.ok(html.includes(dict.about.heading), `LandingPage missing about for ${lang}`);
        assert.ok(html.includes(dict.footer.disclaimer), `LandingPage missing footer for ${lang}`);

        // Voice mic button and privacy disclosure + nearby planned badge + all 6 health cards must be localized
        assert.ok(html.includes(dict.voice.micStartBtn), `Missing visible mic button label for ${lang}`);
        assert.ok(html.includes(dict.voice.privacyDisclosure), `Missing voice privacy disclosure for ${lang}`);
        assert.ok(html.includes(dict.nearbyServices.plannedBadge), `Missing planned badge on nearby services for ${lang}`);
        assert.ok(html.includes(dict.portalHealth.portalNames.parivahan), `Missing Parivahan portal health card for ${lang}`);
        assert.ok(html.includes(dict.portalHealth.portalNames.pm_kisan), `Missing PM-KISAN portal health card for ${lang}`);
        assert.equal(Object.keys(dict.portalHealth.statusLabels).length, 6);
      }

      // Every language must produce a distinct rendered page
      const uniqueHtmlSet = new Set(Object.values(renderedByLang));
      assert.equal(uniqueHtmlSet.size, LANGUAGES.length);
    });

    await t.test('Changing language updates rendered RescueWorkspacePage and BHASHINI pending evidence UI', () => {
      for (const lang of LANGUAGES) {
        const dict = i18nMod.TRANSLATIONS[lang];
        const rawHtml = renderToStaticMarkup(
          React.createElement(
            langCtxMod.LanguageProvider,
            { initialLanguage: lang },
            React.createElement(
              MemoryRouter,
              { initialEntries: ['/workspace'] },
              React.createElement(workspaceMod.RescueWorkspacePage)
            )
          )
        );
        const workspaceHtml = decodeHtml(rawHtml);

        assert.ok(workspaceHtml.includes(dict.workspace.header.title));
        assert.ok(workspaceHtml.includes(dict.workspace.banners.demoNotice));
        assert.ok(workspaceHtml.includes(dict.workspace.conversation.heading));
        assert.ok(workspaceHtml.includes(dict.workspace.timeline.heading));
        assert.ok(workspaceHtml.includes(dict.workspace.states.preview.title));

        // Render RescueResultCard in live Evidence-Only state to verify BHASHINI notice & separated snippets
        const liveContent = {
          state: 'supported',
          mode: 'live_evidence_only',
          demoMode: false,
          geminiEnabled: false,
          evidenceOnly: true,
          aiStatusNotice: 'AI disabled notice',
          detectedPortal: 'National Scholarship Portal (NSP)',
          detectedErrorCode: '904',
          evidenceStatus: 'sufficient_evidence',
          label: 'OFFICIAL EVIDENCE',
          badgeText: 'OFFICIAL EVIDENCE',
          badgeIcon: 'verified',
          badgeClasses: 'bg-success-container text-on-success-container',
          title: 'Official evidence retrieved',
          explanationHeading: 'Summary',
          explanation: 'Retrieved evidence.',
          timelineTimestamp: 'Checked just now',
          timelineSteps: [],
          checklist: [],
          requiredDetails: 'Clarifications',
          warningText: 'Safety warning',
          sources: [],
          evidenceBundle: {
            user_question: 'NSP error 904',
            detected_portal: 'National Scholarship Portal (NSP)',
            detected_portal_id: 'nsp',
            portal_support_tier: 'mvp_supported',
            detected_error_code: '904',
            search_query_used: 'site:scholarships.gov.in "Error 904"',
            retrieval_status: 'sufficient_evidence',
            has_full_webpage_evidence: true,
            has_search_snippet_evidence: true,
            untrusted_data_notice: 'Untrusted data',
            privacy_warnings: [],
            missing_context: [],
            clarification_questions: [],
            search_snippets: [
              {
                user_question: 'NSP error 904',
                detected_portal: 'National Scholarship Portal (NSP)',
                detected_error_code: '904',
                official_source_url: 'https://scholarships.gov.in/faq',
                normalized_domain: 'scholarships.gov.in',
                page_title: 'NSP FAQ',
                extracted_content: 'Snippet text',
                evidence_type: 'search_snippet',
                retrieval_status: 'snippet_only',
                content_trust_level: 'untrusted_search_snippet',
                publication_date: null,
                headings: [],
                instructions: [],
                failure_reason: null,
              },
            ],
            webpage_evidence: [
              {
                user_question: 'NSP error 904',
                detected_portal: 'National Scholarship Portal (NSP)',
                detected_error_code: '904',
                official_source_url: 'https://scholarships.gov.in/faq',
                normalized_domain: 'scholarships.gov.in',
                page_title: 'NSP FAQ',
                extracted_content: 'Full extracted webpage text for AadhaarFaceRD.',
                evidence_type: 'full_webpage',
                retrieval_status: 'extracted',
                content_trust_level: 'untrusted_external_webpage',
                publication_date: '2026-10-26',
                headings: ['Error 904'],
                instructions: [],
                failure_reason: null,
              },
            ],
            failed_extractions: [],
            rejected_unapproved_urls_count: 0,
            status_message: 'Extracted full webpage',
          },
        };

        const rawCardHtml = renderToStaticMarkup(
          React.createElement(
            langCtxMod.LanguageProvider,
            { initialLanguage: lang },
            React.createElement(resultCardMod.RescueResultCard, {
              content: liveContent,
              checkedSteps: {},
              onToggleStep: () => {},
              isEmptySession: false,
              apiErrorMessage: null,
              demoNotice: dict.workspace.banners.evidenceOnlyNotice,
              onLoadSample: () => {},
              onRetryVerification: () => {},
              onAskFollowUp: () => {},
            })
          )
        );
        const cardHtml = decodeHtml(rawCardHtml);

        assert.ok(cardHtml.includes(dict.workspace.resultCard.extractedWebpageHeading));
        assert.ok(cardHtml.includes(dict.workspace.resultCard.searchSnippetsHeading));
        assert.ok(cardHtml.includes('https://scholarships.gov.in/faq'));
        if (lang !== 'en') {
          assert.ok(
            cardHtml.includes(dict.common.bhashiniPendingBadge),
            `Missing BHASHINI pending badge on evidence card for ${lang}`
          );
        }
      }
    });
  } finally {
    await vite.close();
  }
});
