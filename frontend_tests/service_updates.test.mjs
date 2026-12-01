import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const SIX_LANGUAGES = ['en', 'hi', 'te', 'as', 'bn', 'mr'];

function decodeHtml(html) {
  return html
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

test('Service Updates feature tests (Vite SSR)', async (t) => {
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

  t.after(async () => {
    await vite.close();
  });

  const routerDom = await vite.ssrLoadModule('react-router-dom');
  const langCtxMod = await vite.ssrLoadModule('/src/i18n/LanguageContext.tsx');
  const i18nMod = await vite.ssrLoadModule('/src/i18n/index.ts');
  const feedSvcMod = await vite.ssrLoadModule('/src/services/disruptionFeedService.ts');
  const feedSectionMod = await vite.ssrLoadModule('/src/components/landing/DisruptionFeedSection.tsx');
  const cardMod = await vite.ssrLoadModule('/src/components/landing/DisruptionCard.tsx');

  const { MemoryRouter } = routerDom;

  await t.test('Initial render makes zero auto-fetch calls and hides sample cards behind toggle', () => {
    const originalFetch = globalThis.fetch;
    let fetchCalls = 0;
    globalThis.fetch = async () => {
      fetchCalls += 1;
      throw new Error('Unexpected automatic fetch during initial render');
    };

    try {
      for (const lang of SIX_LANGUAGES) {
        const dict = i18nMod.TRANSLATIONS[lang];
        const rawHtml = renderToStaticMarkup(
          React.createElement(
            langCtxMod.LanguageProvider,
            { initialLanguage: lang },
            React.createElement(
              MemoryRouter,
              { initialEntries: ['/'] },
              React.createElement(feedSectionMod.DisruptionFeedSection, {
                onOpenWorkspaceQuery: () => {},
              })
            )
          )
        );
        const html = decodeHtml(rawHtml);

        assert.equal(fetchCalls, 0);
        assert.ok(html.includes(dict.disruptionFeed.loadLiveBtn), `Missing loadLiveBtn for ${lang}`);
        assert.ok(html.includes(dict.disruptionFeed.demoToggleShowBtn), `Missing demoToggleShowBtn for ${lang}`);
        assert.ok(html.includes(dict.disruptionFeed.readyTitle), `Missing readyTitle for ${lang}`);
        assert.ok(
          !html.includes(dict.disruptionFeed.samples[0].headline),
          `Sample headline should stay hidden behind demo toggle by default for ${lang}`
        );
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  await t.test('fetchLiveServiceUpdates builds query params, maps API payload, and surfaces backend errors', async () => {
    const originalFetch = globalThis.fetch;
    const requestedUrls = [];

    globalThis.fetch = async (url) => {
      requestedUrls.push(String(url));
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 'upd-101',
              headline: 'NSP OTR AadhaarFaceRD scheduled maintenance notice',
              summary: 'Portal maintenance on 12 Mar 2026.',
              original_source_url: 'https://scholarships.gov.in/public/notice',
              normalized_domain: 'scholarships.gov.in',
              source_name: 'scholarships.gov.in',
              source_type: 'official_notice',
              portal_id: 'nsp',
              portal_name: 'National Scholarship Portal (NSP)',
              category: 'scholarship',
              publication_date: null,
              event_date: '12 Mar 2026',
              thumbnail_url: null,
              authors: [],
              workspace_query: 'NSP OTR AadhaarFaceRD',
            },
            {
              id: 'upd-102',
              headline: 'PM-KISAN e-KYC status check report',
              summary: 'News coverage of e-KYC verification.',
              original_source_url: 'https://indianexpress.com/article/india/pm-kisan-update/',
              normalized_domain: 'indianexpress.com',
              source_name: 'The Indian Express',
              source_type: 'news_report',
              portal_id: 'pm_kisan',
              portal_name: 'PM-KISAN',
              category: 'farmer',
              publication_date: '01 Mar 2026, 15:30 IST',
              event_date: null,
              thumbnail_url: 'https://indianexpress.com/img/thumb.jpg',
              authors: ['Express News Service'],
              workspace_query: 'PM-KISAN e-KYC update',
            },
          ],
          total: 2,
          fetched_at: '01 Dec 2026, 04:05 IST',
          cache_status: 'fresh',
          warnings: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    try {
      const enDict = i18nMod.TRANSLATIONS.en;
      const result = await feedSvcMod.fetchLiveServiceUpdates(
        {
          portal: 'nsp',
          category: 'scholarship',
          sourceType: 'official_notice',
          query: 'OTR 904',
          language: 'hi',
          refresh: true,
        },
        enDict
      );

      assert.equal(requestedUrls.length, 1);
      const parsed = new URL(requestedUrls[0], 'http://localhost:8000');
      assert.equal(parsed.pathname, '/api/service-updates');
      assert.equal(parsed.searchParams.get('portal'), 'nsp');
      assert.equal(parsed.searchParams.get('category'), 'scholarship');
      assert.equal(parsed.searchParams.get('source_type'), 'official_notice');
      assert.equal(parsed.searchParams.get('q'), 'OTR 904');
      assert.equal(parsed.searchParams.get('language'), 'hi');
      assert.equal(parsed.searchParams.get('refresh'), 'true');

      assert.equal(result.liveConnected, true);
      assert.equal(result.cacheStatus, 'fresh');
      assert.equal(result.fetchedAt, '01 Dec 2026, 04:05 IST');
      assert.equal(result.items.length, 2);
      assert.equal(result.items[0].publicationDate, null);
      assert.equal(result.items[0].eventDate, '12 Mar 2026');
      assert.equal(result.items[1].publicationDate, '01 Mar 2026, 15:30 IST');
      assert.equal(result.items[1].eventDate, null);

      const localNsp = feedSvcMod.filterDisruptionItems(result.items, {
        category: 'all',
        portal: 'nsp',
        sourceType: 'all',
        searchQuery: '',
      });
      assert.equal(localNsp.length, 1);
      assert.equal(localNsp[0].id, 'upd-101');

      const localNews = feedSvcMod.filterDisruptionItems(result.items, {
        category: 'all',
        portal: 'all',
        sourceType: 'news_report',
        searchQuery: 'pm-kisan',
      });
      assert.equal(localNews.length, 1);
      assert.equal(localNews[0].id, 'upd-102');

      globalThis.fetch = async () =>
        new Response(JSON.stringify({ detail: 'Scrapingdog rate limit reached' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        });
      await assert.rejects(
        () => feedSvcMod.fetchLiveServiceUpdates({ language: 'en' }, enDict),
        (err) => err?.statusCode === 429 && err.message.includes('rate limit')
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  await t.test('DisruptionCard renders source classifications and separates unavailable dates cleanly', () => {
    const dict = i18nMod.TRANSLATIONS.en;

    const stripTags = (markup) => decodeHtml(markup).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    const officialText = stripTags(
      renderToStaticMarkup(
        React.createElement(
          langCtxMod.LanguageProvider,
          { initialLanguage: 'en' },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/'] },
            React.createElement(cardMod.DisruptionCard, {
              item: {
                id: 'card-official',
                category: 'access',
                sourceType: 'official_notice',
                sourceTypeLabel: 'Official Notice',
                headline: 'UIDAI myAadhaar Scheduled Maintenance',
                summary: 'Planned downtime window.',
                portalId: 'uidai',
                portal: 'UIDAI (Aadhaar)',
                sourceName: 'uidai.gov.in',
                publicationDate: null,
                eventDate: '14 Mar 2026',
                thumbnailUrl: null,
                authors: [],
                originalSourceUrl: 'https://uidai.gov.in/notice',
                workspaceQuery: 'UIDAI maintenance',
                isIllustrativeSample: false,
              },
            })
          )
        )
      )
    );

    assert.ok(officialText.includes('Official Notice'));
    assert.ok(officialText.includes(`${dict.disruptionFeed.publishedDateLabel}: ${dict.disruptionFeed.dateUnavailable}`));
    assert.ok(officialText.includes(`${dict.disruptionFeed.eventDateLabel}: 14 Mar 2026`));

    const officialHtmlRaw = decodeHtml(
      renderToStaticMarkup(
        React.createElement(
          langCtxMod.LanguageProvider,
          { initialLanguage: 'en' },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/'] },
            React.createElement(cardMod.DisruptionCard, {
              item: {
                id: 'card-official-raw',
                category: 'access',
                sourceType: 'official_notice',
                sourceTypeLabel: 'Official Notice',
                headline: 'UIDAI myAadhaar Scheduled Maintenance',
                summary: 'Planned downtime window.',
                portalId: 'uidai',
                portal: 'UIDAI (Aadhaar)',
                sourceName: 'uidai.gov.in',
                publicationDate: null,
                eventDate: '14 Mar 2026',
                thumbnailUrl: null,
                authors: [],
                originalSourceUrl: 'https://uidai.gov.in/notice',
                workspaceQuery: 'UIDAI maintenance',
                isIllustrativeSample: false,
              },
            })
          )
        )
      )
    );
    assert.ok(officialHtmlRaw.includes('rel="noopener noreferrer"'));

    const publicText = stripTags(
      renderToStaticMarkup(
        React.createElement(
          langCtxMod.LanguageProvider,
          { initialLanguage: 'en' },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/'] },
            React.createElement(cardMod.DisruptionCard, {
              item: {
                id: 'card-public',
                category: 'announcements',
                sourceType: 'other_public_source',
                sourceTypeLabel: 'Other Public Source',
                headline: 'Regional portal update note',
                summary: 'Public notice without event date.',
                portalId: null,
                portal: 'Public Services (General)',
                sourceName: 'examplepublic.gov.in',
                publicationDate: '01 Dec 2026, 03:00 IST',
                eventDate: null,
                thumbnailUrl: null,
                authors: [],
                originalSourceUrl: 'https://examplepublic.gov.in/note',
                workspaceQuery: 'Regional portal update note',
                isIllustrativeSample: false,
              },
            })
          )
        )
      )
    );

    assert.ok(publicText.includes('Other Public Source'));
    assert.ok(publicText.includes(`${dict.disruptionFeed.publishedDateLabel}: 01 Dec 2026, 03:00 IST`));
    assert.ok(publicText.includes(`${dict.disruptionFeed.eventDateLabel}: ${dict.disruptionFeed.dateUnavailable}`));
  });
});
