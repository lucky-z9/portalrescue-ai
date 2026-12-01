import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const LANGUAGES = ['en', 'hi', 'te', 'as', 'bn', 'mr'];

const MOCK_PORTALS = [
  {
    id: 'uidai',
    name: 'UIDAI (Aadhaar)',
    url: 'https://uidai.gov.in/',
    domain: 'uidai.gov.in',
    http_status: 200,
    status: 'reachable',
    checked_at: '2026-12-01T05:30:00Z',
    response_time_ms: 412,
    detail: 'Direct HTTP 200 and Scrapingdog retrieved usable webpage HTML.',
    direct_check: {
      status: 'reachable',
      http_status: 200,
      response_time_ms: 412,
      checked_at: '2026-12-01T05:30:00Z',
      detail: 'HTTP 200',
    },
    scraper_check: {
      status: 'success',
      usable_content: true,
      origin_http_status: null,
      content_length: 14200,
      title: 'Unique Identification Authority of India',
      response_time_ms: 1180,
      checked_at: '2026-12-01T05:30:00Z',
      detail: 'Scraping succeeded; usable HTML retrieved.',
    },
  },
  {
    id: 'pm_kisan',
    name: 'PM-KISAN',
    url: 'https://pmkisan.gov.in/',
    domain: 'pmkisan.gov.in',
    http_status: null,
    status: 'reachable',
    checked_at: '2026-12-01T05:30:01Z',
    response_time_ms: 950,
    detail: 'Direct check failed; Scrapingdog retrieved usable webpage HTML.',
    direct_check: {
      status: 'unable_to_verify',
      http_status: null,
      response_time_ms: 320,
      checked_at: '2026-12-01T05:30:01Z',
      detail: 'TLS/SSL verification failed.',
    },
    scraper_check: {
      status: 'success',
      usable_content: true,
      origin_http_status: null,
      content_length: 18500,
      title: 'PM Kisan Samman Nidhi',
      response_time_ms: 950,
      checked_at: '2026-12-01T05:30:01Z',
      detail: 'Scraping succeeded; usable HTML retrieved.',
    },
  },
  {
    id: 'incometax',
    name: 'Income Tax Portal',
    url: 'https://www.incometax.gov.in/iec/foportal/',
    domain: 'www.incometax.gov.in',
    http_status: 200,
    status: 'reachable',
    checked_at: '2026-12-01T05:30:02Z',
    response_time_ms: 210,
    detail: 'Direct HTTP 200; Scrapingdog encountered browser challenge.',
    direct_check: {
      status: 'reachable',
      http_status: 200,
      response_time_ms: 210,
      checked_at: '2026-12-01T05:30:02Z',
      detail: 'HTTP 200',
    },
    scraper_check: {
      status: 'challenge',
      usable_content: false,
      origin_http_status: null,
      content_length: 980,
      title: 'Just a moment...',
      response_time_ms: 1400,
      checked_at: '2026-12-01T05:30:02Z',
      detail: 'Browser verification challenge detected.',
    },
  },
  {
    id: 'nsp',
    name: 'National Scholarship Portal (NSP)',
    url: 'https://scholarships.gov.in/',
    domain: 'scholarships.gov.in',
    http_status: 503,
    status: 'responding_with_error',
    checked_at: '2026-12-01T05:30:02Z',
    response_time_ms: 540,
    detail: 'Origin returned HTTP 503.',
    direct_check: {
      status: 'responding_with_error',
      http_status: 503,
      response_time_ms: 540,
      checked_at: '2026-12-01T05:30:02Z',
      detail: 'HTTP 503 Service Unavailable',
    },
    scraper_check: {
      status: 'failed',
      usable_content: false,
      origin_http_status: 503,
      content_length: 120,
      title: '503 Service Unavailable',
      response_time_ms: 880,
      checked_at: '2026-12-01T05:30:02Z',
      detail: 'Origin returned HTTP 503 via scraper.',
    },
  },
  {
    id: 'umang',
    name: 'UMANG',
    url: 'https://web.umang.gov.in/',
    domain: 'web.umang.gov.in',
    http_status: null,
    status: 'unable_to_verify',
    checked_at: '2026-12-01T05:30:03Z',
    response_time_ms: 610,
    detail: 'Blocked directly and via scraper.',
    direct_check: {
      status: 'unable_to_verify',
      http_status: 403,
      response_time_ms: 290,
      checked_at: '2026-12-01T05:30:03Z',
      detail: 'HTTP 403',
    },
    scraper_check: {
      status: 'captcha',
      usable_content: false,
      origin_http_status: null,
      content_length: 410,
      title: 'Verification',
      response_time_ms: 610,
      checked_at: '2026-12-01T05:30:03Z',
      detail: 'CAPTCHA page detected in scraped response.',
    },
  },
  {
    id: 'parivahan',
    name: 'Parivahan',
    url: 'https://parivahan.gov.in/',
    domain: 'parivahan.gov.in',
    http_status: 200,
    status: 'reachable',
    checked_at: '2026-12-01T05:30:03Z',
    response_time_ms: 305,
    detail: 'Direct HTTP 200 and Scrapingdog retrieved usable webpage HTML.',
    direct_check: {
      status: 'reachable',
      http_status: 200,
      response_time_ms: 305,
      checked_at: '2026-12-01T05:30:03Z',
      detail: 'HTTP 200',
    },
    scraper_check: {
      status: 'success',
      usable_content: true,
      origin_http_status: null,
      content_length: 22100,
      title: 'Parivahan Sewa',
      response_time_ms: 1010,
      checked_at: '2026-12-01T05:30:03Z',
      detail: 'Scraping succeeded; usable HTML retrieved.',
    },
  },
];

const MOCK_SUMMARY = {
  total_portals: 6,
  reachable_count: 4,
  responding_with_error_count: 1,
  unable_to_verify_count: 1,
  timed_out_count: 0,
  unreachable_count: 0,
  direct_reachable_count: 3,
  scraper_usable_count: 3,
};

test('PortalHealthSectionView renders dual verification checks across 6 languages without conflating Scrapingdog 200', async () => {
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
    const phMod = await vite.ssrLoadModule('/src/components/landing/PortalHealthSection.tsx');
    const apiMod = await vite.ssrLoadModule('/src/services/portalHealthApi.ts');

    const { TRANSLATIONS } = i18nMod;
    const { LanguageProvider } = langCtxMod;
    const { PortalHealthSectionView } = phMod;
    const { fetchPortalHealth } = apiMod;

    for (const lang of LANGUAGES) {
      const dict = TRANSLATIONS[lang];
      const html = renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          { initialLanguage: lang },
          React.createElement(PortalHealthSectionView, {
            portals: MOCK_PORTALS,
            overallSummary: MOCK_SUMMARY,
            lastRefreshedAt: '2026-12-01T05:30:03Z',
            isLoading: false,
            errorMessage: null,
            onRefresh: () => {},
          })
        )
      );

      // Overall summary banner & counts rendered
      assert.ok(html.includes(dict.portalHealth.overallPartialLabel), `Missing overall summary in ${lang}`);
      assert.ok(html.includes('4/6'), `Missing verified count 4/6 in ${lang}`);
      assert.ok(html.includes('3/6'), `Missing method count 3/6 in ${lang}`);

      // All 6 portals rendered
      for (const portal of MOCK_PORTALS) {
        assert.ok(html.includes(portal.domain), `Missing ${portal.domain} in ${lang}`);
      }

      // Direct check & Scrapingdog retrieval labels + scraper statuses
      assert.ok(html.includes(dict.portalHealth.directCheckLabel), `Missing direct label in ${lang}`);
      assert.ok(html.includes(dict.portalHealth.scraperCheckLabel), `Missing scraper label in ${lang}`);
      assert.ok(html.includes(dict.portalHealth.scraperStatusLabels.success), `Missing success scraper label in ${lang}`);
      assert.ok(html.includes(dict.portalHealth.scraperStatusLabels.challenge), `Missing challenge scraper label in ${lang}`);
      assert.ok(html.includes(dict.portalHealth.scraperStatusLabels.captcha), `Missing captcha scraper label in ${lang}`);

      // Required disclaimer preserved
      assert.ok(html.includes(dict.portalHealth.accessibilityNoteDesktop), `Missing disclaimer in ${lang}`);

      // Scrapingdog 200 must NEVER appear as "HTTP 200" on PM-KISAN card (whose direct check had no HTTP 200 and origin_http_status is null)
      const pmKisanIndex = html.indexOf('pmkisan.gov.in');
      const incometaxIndex = html.indexOf('www.incometax.gov.in');
      assert.ok(pmKisanIndex !== -1 && incometaxIndex > pmKisanIndex);
      const pmKisanCard = html.slice(pmKisanIndex, incometaxIndex);
      assert.ok(!pmKisanCard.includes(`${dict.common.httpPrefix} 200`), `PM-KISAN card falsely displayed HTTP 200 in ${lang}`);
      assert.ok(pmKisanCard.includes('950'), `Missing response time on PM-KISAN in ${lang}`);
    }

    // Verify fetchPortalHealth query param behavior for refresh=false vs refresh=true
    const requestedUrls = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      requestedUrls.push(String(url));
      return new Response(
        JSON.stringify({
          checked_at: '2026-12-01T05:30:03Z',
          cached: false,
          note: 'Disclaimer',
          overall_summary: MOCK_SUMMARY,
          portals: MOCK_PORTALS,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    };
    try {
      await fetchPortalHealth(undefined, false);
      await fetchPortalHealth(undefined, true);
      assert.equal(requestedUrls.length, 2);
      assert.ok(requestedUrls[0].endsWith('/api/portal-health'));
      assert.ok(requestedUrls[1].endsWith('/api/portal-health?refresh=true'));
    } finally {
      globalThis.fetch = originalFetch;
    }
  } finally {
    await vite.close();
  }
});
