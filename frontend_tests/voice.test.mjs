import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const SIX_LANGUAGES = [
  ['en', 'en-IN'],
  ['hi', 'hi-IN'],
  ['te', 'te-IN'],
  ['as', 'as-IN'],
  ['bn', 'bn-IN'],
  ['mr', 'mr-IN'],
];

function createMockEvidenceOnlyResponse(overrides = {}) {
  return {
    mode: 'live_evidence_only',
    demo_mode: false,
    demo_notice: 'LIVE EVIDENCE-ONLY MODE — AI DISABLED',
    gemini_enabled: false,
    evidence_only: true,
    ai_status_notice: 'AI guidance is disabled.',
    is_sample_match: false,
    query: 'NSP error 904',
    detected_portal: 'National Scholarship Portal (NSP)',
    detected_error_code: '904',
    detected_language: 'en',
    response_language: 'en',
    verification_status: 'supported',
    verification_label: 'OFFICIAL EVIDENCE',
    title: 'Official portal evidence retrieved (AI disabled)',
    explanation_heading: 'Retrieved Official Evidence',
    explanation: 'Extracted evidence from official portal.',
    likely_cause: null,
    assistant_message: 'Retrieved 1 full official webpage from https://scholarships.gov.in/faq.',
    timeline_timestamp: 'Checked just now',
    timeline_steps: [],
    checklist: [],
    required_details: 'Clarifications',
    warning_text: 'Never share Aadhaar or OTP.',
    limitations: [],
    model_used: null,
    evidence_status: 'sufficient_evidence',
    sources: [],
    evidence_bundle: {
      user_question: 'NSP error 904',
      detected_portal: 'National Scholarship Portal (NSP)',
      detected_portal_id: 'nsp',
      portal_support_tier: 'mvp_supported',
      detected_error_code: '904',
      search_query_used: 'site:scholarships.gov.in "Error 904"',
      retrieval_status: 'sufficient_evidence',
      has_full_webpage_evidence: true,
      has_search_snippet_evidence: true,
      untrusted_data_notice: 'Untrusted external data.',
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
          extracted_content: 'Snippet about Error 904.',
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
          page_title: 'NSP Student Announcements',
          extracted_content:
            'Update UIDAI AadhaarFaceRD App from https://play.google.com/store before retrying face authentication.',
          evidence_type: 'full_webpage',
          retrieval_status: 'extracted',
          content_trust_level: 'untrusted_external_webpage',
          publication_date: '2026-10-26',
          headings: ['Face Authentication Error 904'],
          instructions: [],
          failure_reason: null,
        },
      ],
      failed_extractions: [],
      rejected_unapproved_urls_count: 0,
      status_message: 'Extracted full webpage evidence from 1 official page(s).',
    },
    ...overrides,
  };
}

test('Phase 2 browser Web Speech input, output, modality, privacy, and error handling', async (t) => {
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
    const configMod = await vite.ssrLoadModule('/src/utils/speechConfig.ts');
    const sessionMod = await vite.ssrLoadModule('/src/utils/speechSession.ts');
    const speechTextMod = await vite.ssrLoadModule('/src/utils/speechText.ts');
    const i18nMod = await vite.ssrLoadModule('/src/i18n/index.ts');
    const langCtxMod = await vite.ssrLoadModule('/src/i18n/LanguageContext.tsx');
    const apiMod = await vite.ssrLoadModule('/src/services/rescueApi.ts');
    const voiceInputBarMod = await vite.ssrLoadModule('/src/components/voice/VoiceInputBar.tsx');
    const voiceOutputMod = await vite.ssrLoadModule('/src/components/voice/VoiceOutputPlayer.tsx');
    const workspaceMod = await vite.ssrLoadModule('/src/pages/RescueWorkspacePage.tsx');
    const { MemoryRouter } = await vite.ssrLoadModule('react-router-dom');

    await t.test('SpeechRecognition & SpeechSynthesis feature detection and all 6 language mappings', () => {
      for (const [uiLang, expectedLocale] of SIX_LANGUAGES) {
        assert.equal(configMod.getSpeechLocale(uiLang), expectedLocale);
      }

      class StandardSpeechRec {}
      class WebkitSpeechRec {}
      class FakeUtterance {}

      assert.equal(configMod.getSpeechRecognitionConstructor({}), null);
      assert.equal(
        configMod.getSpeechRecognitionConstructor({ SpeechRecognition: StandardSpeechRec }),
        StandardSpeechRec
      );
      assert.equal(
        configMod.getSpeechRecognitionConstructor({ webkitSpeechRecognition: WebkitSpeechRec }),
        WebkitSpeechRec
      );

      assert.equal(configMod.isSpeechSynthesisSupported({}), false);
      assert.equal(
        configMod.isSpeechSynthesisSupported({
          speechSynthesis: { speak: () => {}, getVoices: () => [] },
          SpeechSynthesisUtterance: FakeUtterance,
        }),
        true
      );
    });

    await t.test('Recognition start, interim/final transcript, edit, stop, and no-speech handling', async () => {
      const instances = [];
      class MockSpeechRecognition {
        constructor() {
          this.lang = '';
          this.continuous = false;
          this.interimResults = false;
          this.maxAlternatives = 1;
          this.onstart = null;
          this.onresult = null;
          this.onerror = null;
          this.onend = null;
          this.onspeechend = null;
          this.stopped = false;
          this.aborted = false;
          instances.push(this);
        }
        start() {
          this.onstart?.({});
        }
        stop() {
          this.stopped = true;
          this.onend?.({});
        }
        abort() {
          this.aborted = true;
        }
      }

      let latest = null;
      const controller = sessionMod.createVoiceRecognitionController({
        language: 'hi',
        getCtor: () => MockSpeechRecognition,
        onChange: (snap) => {
          latest = snap;
        },
      });

      await controller.startListening();
      assert.equal(instances.length, 1);
      assert.equal(instances[0].lang, 'hi-IN');
      assert.equal(latest.voiceState, 'listening');

      // Interim result followed by final result
      instances[0].onresult?.({
        resultIndex: 0,
        results: [{ isFinal: false, length: 1, 0: { transcript: 'NSP Error' } }],
      });
      assert.equal(latest.interimTranscript, 'NSP Error');

      instances[0].onresult?.({
        resultIndex: 0,
        results: [{ isFinal: true, length: 1, 0: { transcript: 'NSP Error 904 help' } }],
      });
      controller.stopListening();
      assert.equal(instances[0].stopped, true);
      assert.equal(latest.voiceState, 'transcript_ready');
      assert.equal(latest.transcript, 'NSP Error 904 help');

      // Edit transcript before submission
      controller.setTranscript('NSP Error 904 AadhaarFaceRD issue');
      assert.equal(latest.transcript, 'NSP Error 904 AadhaarFaceRD issue');

      // Unexpected stop with empty audio -> no_speech error
      await controller.startListening();
      instances[1].onend?.({});
      assert.equal(latest.voiceState, 'error');
      assert.equal(latest.errorCategory, 'no_speech');
    });

    await t.test('Microphone permission denial, unsupported language, and on-device detection', async () => {
      const deniedInstances = [];
      class PermissionDeniedRec {
        constructor() {
          deniedInstances.push(this);
        }
        start() {
          this.onerror?.({ error: 'not-allowed' });
        }
        stop() {}
        abort() {}
      }

      let deniedSnap = null;
      const deniedCtrl = sessionMod.createVoiceRecognitionController({
        language: 'te',
        getCtor: () => PermissionDeniedRec,
        onChange: (snap) => {
          deniedSnap = snap;
        },
      });
      await deniedCtrl.startListening();
      assert.equal(deniedSnap.voiceState, 'error');
      assert.equal(deniedSnap.errorCategory, 'permission_denied');
      assert.equal(deniedInstances[0].lang, 'te-IN');

      // Unsupported language via SpeechRecognition.available() without switching to English
      let startedWhenUnavailable = false;
      class UnavailableLangRec {
        static async available({ processLocally }) {
          return processLocally ? 'unavailable' : 'unavailable';
        }
        start() {
          startedWhenUnavailable = true;
        }
        stop() {}
        abort() {}
      }

      let unsupportedSnap = null;
      const unsupportedCtrl = sessionMod.createVoiceRecognitionController({
        language: 'as',
        getCtor: () => UnavailableLangRec,
        onChange: (snap) => {
          unsupportedSnap = snap;
        },
      });
      await unsupportedCtrl.startListening();
      assert.equal(startedWhenUnavailable, false);
      assert.equal(unsupportedSnap.speechLocale, 'as-IN');
      assert.equal(unsupportedSnap.voiceState, 'error');
      assert.equal(unsupportedSnap.errorCategory, 'language_not_supported');

      // On-device available only sets processLocally when browser reports available
      let localInstance = null;
      class OnDeviceRec {
        static async available({ processLocally }) {
          return processLocally ? 'available' : 'available';
        }
        constructor() {
          this.processLocally = false;
          localInstance = this;
        }
        start() {}
        stop() {}
        abort() {}
      }
      const localCtrl = sessionMod.createVoiceRecognitionController({
        language: 'bn',
        getCtor: () => OnDeviceRec,
        onChange: () => {},
      });
      await localCtrl.startListening();
      assert.equal(localInstance.lang, 'bn-IN');
      assert.equal(localInstance.processLocally, true);
    });

    await t.test('SpeechSynthesis play, pause, resume, stop, replay, missing voices, and error handling', () => {
      const spokenUtterances = [];
      const listeners = {};
      let currentVoices = [{ name: 'English India', lang: 'en-IN', localService: true }];
      let cancelCount = 0;
      let pauseCount = 0;
      let resumeCount = 0;

      class FakeUtterance {
        constructor(text) {
          this.text = text;
          this.lang = '';
          this.voice = null;
          this.onstart = null;
          this.onpause = null;
          this.onresume = null;
          this.onend = null;
          this.onerror = null;
        }
      }

      const mockSynth = {
        getVoices: () => currentVoices,
        speak: (u) => {
          spokenUtterances.push(u);
          u.onstart?.();
        },
        cancel: () => {
          cancelCount += 1;
        },
        pause: () => {
          pauseCount += 1;
        },
        resume: () => {
          resumeCount += 1;
        },
        addEventListener: (ev, fn) => {
          listeners[ev] = fn;
        },
        removeEventListener: (ev) => {
          delete listeners[ev];
        },
      };

      let synthSnap = null;
      const synthCtrl = sessionMod.createVoiceSynthesisController({
        getSynth: () => mockSynth,
        getUtteranceCtor: () => FakeUtterance,
        onChange: (s) => {
          synthSnap = s;
        },
      });

      // Play in en-IN -> selects English India voice
      synthCtrl.play('Official NSP update retrieved.', 'en-IN');
      assert.equal(spokenUtterances.length, 1);
      assert.equal(synthSnap.playbackState, 'speaking');
      assert.equal(synthSnap.matchedVoice.name, 'English India');

      // Pause & Resume
      synthCtrl.pause();
      assert.equal(pauseCount, 1);
      assert.equal(synthSnap.playbackState, 'paused');

      synthCtrl.resume();
      assert.equal(resumeCount, 1);
      assert.equal(synthSnap.playbackState, 'speaking');

      // Stop transitions cleanly to idle without triggering error
      synthCtrl.stop();
      assert.ok(cancelCount >= 1);
      assert.equal(synthSnap.playbackState, 'idle');

      // Replay speaks again
      synthCtrl.replay();
      assert.equal(spokenUtterances.length, 2);
      spokenUtterances[1].onend?.();
      assert.equal(synthSnap.playbackState, 'completed');

      // Playback error sets playback_interrupted
      spokenUtterances[1].onerror?.({ error: 'synthesis-failed' });
      assert.equal(synthSnap.playbackState, 'error');
      assert.equal(synthSnap.errorCategory, 'playback_interrupted');

      // Missing matching system voice (request hi-IN when only en-IN voice exists) -> refuses unrelated fallback!
      const countBeforeMissing = spokenUtterances.length;
      synthCtrl.play('हिंदी सारांश', 'hi-IN');
      assert.equal(spokenUtterances.length, countBeforeMissing);
      assert.equal(synthSnap.playbackState, 'error');
      assert.equal(synthSnap.errorCategory, 'voice_unavailable');
      assert.equal(synthSnap.matchedVoice, null);

      // Once voiceschanged fires with a hi-IN voice, refreshVoices + replay works!
      currentVoices = [...currentVoices, { name: 'Hindi Voice', lang: 'hi-IN', localService: true }];
      synthCtrl.refreshVoices();
      synthCtrl.replay();
      assert.equal(spokenUtterances.length, countBeforeMissing + 1);
      assert.equal(synthSnap.matchedVoice.lang, 'hi-IN');
      assert.equal(synthSnap.playbackState, 'speaking');

      // Stopping / replacing speech ignores stale async onend or onerror from previous utterance
      const oldUtterance = spokenUtterances[spokenUtterances.length - 1];
      synthCtrl.play('New official solution retrieved.', 'en-IN');
      const newestUtterance = spokenUtterances[spokenUtterances.length - 1];
      assert.equal(synthSnap.playbackState, 'speaking');
      oldUtterance.onend?.();
      oldUtterance.onerror?.({ error: 'interrupted' });
      assert.equal(synthSnap.playbackState, 'speaking');
      newestUtterance.onend?.();
      assert.equal(synthSnap.playbackState, 'completed');

      // Async browser voice loading (getVoices() initially []) auto-retries on refreshVoices when voices arrive
      currentVoices = [];
      const beforeAsyncCount = spokenUtterances.length;
      synthCtrl.play('Telugu official status check', 'te-IN');
      assert.equal(spokenUtterances.length, beforeAsyncCount);
      assert.equal(synthSnap.errorCategory, 'voice_unavailable');
      currentVoices = [{ name: 'Telugu India', lang: 'te-IN', localService: true }];
      synthCtrl.refreshVoices();
      assert.equal(spokenUtterances.length, beforeAsyncCount + 1);
      assert.equal(synthSnap.matchedVoice.lang, 'te-IN');
      assert.equal(synthSnap.playbackState, 'speaking');
    });

    await t.test('Evidence-only speakable text covers problem, steps, warnings, sufficiency across 6 languages without URLs or JSON', () => {
      const enDict = i18nMod.getTranslation('en');
      const liveResp = createMockEvidenceOnlyResponse({
        title: 'NSP Face Auth Error 904',
        likely_cause: 'Outdated AadhaarFaceRD app on device.',
        warning_text:
          'Never share your Aadhaar number, OTP, or password. Check https://scholarships.gov.in directly {"debug":"ignore"}.',
      });
      liveResp.evidence_bundle.webpage_evidence[0].instructions = [
        'Install latest AadhaarFaceRD app',
        'Unlock Aadhaar biometrics before OTR',
      ];

      const speakable = speechTextMod.buildSpeakableResponseText(liveResp, 'en', enDict);
      assert.equal(speakable.hasEvidence, true);
      assert.equal(speakable.speechLocale, 'en-IN');
      assert.ok(!/https?:\/\//i.test(speakable.text), 'Speakable text must strip raw https URLs');
      assert.ok(!/"debug"\s*:/i.test(speakable.text), 'Speakable text must strip technical JSON');
      assert.ok(speakable.text.includes(enDict.voice.output.evidenceSufficientLabel));
      assert.ok(speakable.text.includes('National Scholarship Portal'));
      assert.ok(speakable.text.includes('904'));
      assert.ok(speakable.text.includes('Install latest AadhaarFaceRD app'));
      assert.ok(speakable.text.includes(enDict.voice.output.warningsPrefix));
      assert.ok(speakable.text.includes(enDict.workspace.banners.evidenceOnlyNotice));

      // Deduplicate safety note so repeated privacy sentences are not spoken twice
      const aadhaarMentions = speakable.text.match(/Never share your Aadhaar number, OTP, or password/gi) ?? [];
      assert.equal(aadhaarMentions.length, 1);

      // Works across all 6 supported UI languages with matching speechLocale
      for (const [uiLang, expectedLocale] of SIX_LANGUAGES) {
        const dict = i18nMod.getTranslation(uiLang);
        const localized = speechTextMod.buildSpeakableResponseText(liveResp, uiLang, dict);
        assert.equal(localized.speechLocale, expectedLocale);
        assert.ok(localized.text.includes(dict.voice.output.evidenceSufficientLabel));
        assert.ok(localized.text.includes(dict.voice.output.problemPrefix));
        assert.ok(localized.text.includes(dict.voice.output.warningsPrefix));
      }

      // No reliable evidence found -> clearly announces insufficient evidence without guessing
      const emptyResp = createMockEvidenceOnlyResponse({
        verification_status: 'unconfirmed',
        verification_label: 'INSUFFICIENT EVIDENCE',
        evidence_status: 'no_search_results',
        assistant_message: 'No search results were returned for the official query.',
        evidence_bundle: {
          ...liveResp.evidence_bundle,
          retrieval_status: 'no_search_results',
          has_full_webpage_evidence: false,
          has_search_snippet_evidence: false,
          search_snippets: [],
          webpage_evidence: [],
          status_message: 'No search results were returned for the official query.',
        },
      });
      const emptySpeakable = speechTextMod.buildSpeakableResponseText(emptyResp, 'en', enDict);
      assert.equal(emptySpeakable.hasEvidence, false);
      assert.ok(emptySpeakable.text.includes(enDict.voice.output.evidenceInsufficientLabel));
      assert.ok(emptySpeakable.text.includes(enDict.workspace.resultCard.insufficientEvidenceHeading));
    });

    await t.test('Rescue API submission sends JSON question text only (no audio uploads)', async () => {
      const originalFetch = globalThis.fetch;
      const recordedRequests = [];
      globalThis.fetch = async (url, init) => {
        recordedRequests.push({ url, init });
        return {
          ok: true,
          status: 200,
          json: async () => createMockEvidenceOnlyResponse(),
        };
      };

      try {
        const res = await apiMod.fetchRescuePlan({
          question: 'NSP error 904 AadhaarFaceRD',
          language: 'en',
        });
        assert.equal(recordedRequests.length, 1);
        assert.match(String(recordedRequests[0].url), /\/api\/rescue$/);
        assert.equal(recordedRequests[0].init.headers['Content-Type'], 'application/json');
        assert.equal(typeof recordedRequests[0].init.body, 'string');
        assert.deepEqual(JSON.parse(recordedRequests[0].init.body), {
          question: 'NSP error 904 AadhaarFaceRD',
          language: 'en',
        });
        assert.equal(res.evidence_only, true);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    await t.test('VoiceInputBar, VoiceOutputPlayer, and Strict Modality Rendering (Typed vs Voice)', () => {
      const enDict = i18nMod.getTranslation('en');
      const liveResp = createMockEvidenceOnlyResponse();

      // 1. VoiceInputBar transcript_ready renders editable textarea + Submit Question
      const barHtml = renderToStaticMarkup(
        React.createElement(
          langCtxMod.LanguageProvider,
          { initialLanguage: 'en' },
          React.createElement(voiceInputBarMod.VoiceInputBar, {
            voiceState: 'transcript_ready',
            speechLocale: 'en-IN',
            onDeviceAvailable: false,
            transcript: 'NSP error 904 edit check',
            interimTranscript: '',
            errorCategory: null,
            isSubmitting: false,
            onStartListening: () => {},
            onStopListening: () => {},
            onCancelListening: () => {},
            onTranscriptChange: () => {},
            onSubmitVoice: () => {},
            onFallbackToTyped: () => {},
          })
        )
      );
      assert.ok(barHtml.includes(enDict.voice.privacyDisclosure));
      assert.ok(barHtml.includes('NSP error 904 edit check'));
      assert.ok(barHtml.includes(enDict.voice.submitVoiceBtn));

      // 2. VoiceOutputPlayer renders all 5 visible controls (Play/Pause/Resume/Stop/Replay) and handles missing voice
      const controlsHtml = renderToStaticMarkup(
        React.createElement(
          langCtxMod.LanguageProvider,
          { initialLanguage: 'en' },
          React.createElement(voiceOutputMod.VoiceOutputPlayer, {
            inputModality: 'voice',
            playbackState: 'speaking',
            matchedVoice: { name: 'English India', lang: 'en-IN' },
            errorCategory: null,
            spokenText: 'Grounded solution summary',
            speechLocale: 'en-IN',
            onPlay: () => {},
            onPause: () => {},
            onResume: () => {},
            onStop: () => {},
            onReplay: () => {},
          })
        )
      );
      assert.ok(controlsHtml.includes(enDict.voice.output.playBtn));
      assert.ok(controlsHtml.includes(enDict.voice.output.pauseBtn));
      assert.ok(controlsHtml.includes(enDict.voice.output.resumeBtn));
      assert.ok(controlsHtml.includes(enDict.voice.output.stopBtn));
      assert.ok(controlsHtml.includes(enDict.voice.output.replayBtn));

      const playerHtml = renderToStaticMarkup(
        React.createElement(
          langCtxMod.LanguageProvider,
          { initialLanguage: 'hi' },
          React.createElement(voiceOutputMod.VoiceOutputPlayer, {
            playbackState: 'error',
            matchedVoice: null,
            errorCategory: 'voice_unavailable',
            spokenText: 'हिंदी साक्ष्य पाठ',
            speechLocale: 'hi-IN',
            onPlay: () => {},
            onPause: () => {},
            onResume: () => {},
            onStop: () => {},
            onReplay: () => {},
          })
        )
      );
      const hiDict = i18nMod.getTranslation('hi');
      assert.ok(playerHtml.includes(hiDict.voice.errors.voice_unavailable));
      assert.ok(playerHtml.includes(hiDict.voice.output.showTranscriptBtn));

      // 3. RescueWorkspacePage typed response renders manual Listen button (no auto-play), voice response renders full VoiceOutputPlayer
      const typedHtml = renderToStaticMarkup(
        React.createElement(
          langCtxMod.LanguageProvider,
          { initialLanguage: 'en' },
          React.createElement(
            MemoryRouter,
            {
              initialEntries: [
                {
                  pathname: '/workspace',
                  state: { rescueResponse: liveResp, inputMode: 'typed' },
                },
              ],
            },
            React.createElement(workspaceMod.RescueWorkspacePage)
          )
        )
      );
      assert.ok(typedHtml.includes(enDict.voice.output.listenBtn));
      assert.ok(typedHtml.includes(enDict.voice.output.modeTypedNotice));
      assert.ok(!typedHtml.includes(enDict.voice.output.modeVoiceNotice));
      assert.ok(typedHtml.includes('https://scholarships.gov.in/faq'));

      const voiceHtml = renderToStaticMarkup(
        React.createElement(
          langCtxMod.LanguageProvider,
          { initialLanguage: 'en' },
          React.createElement(
            MemoryRouter,
            {
              initialEntries: [
                {
                  pathname: '/workspace',
                  state: { rescueResponse: liveResp, inputMode: 'voice' },
                },
              ],
            },
            React.createElement(workspaceMod.RescueWorkspacePage)
          )
        )
      );
      assert.ok(voiceHtml.includes(enDict.voice.output.heading));
      assert.ok(voiceHtml.includes(enDict.voice.output.modeVoiceNotice));
      assert.ok(voiceHtml.includes(enDict.voice.output.playBtn));
      assert.ok(voiceHtml.includes(enDict.voice.output.pauseBtn));
      assert.ok(voiceHtml.includes(enDict.voice.output.resumeBtn));
      assert.ok(voiceHtml.includes(enDict.voice.output.stopBtn));
      assert.ok(voiceHtml.includes(enDict.voice.output.replayBtn));
      assert.ok(voiceHtml.includes('https://scholarships.gov.in/faq'));
    });
  } finally {
    await vite.close();
  }
});
