import type { TranslationDictionary, UiLanguage } from '../i18n/types';
import type {
  EvidenceBundle,
  RescueApiResponse,
  WorkspaceStateContent,
} from '../types/portal';
import { getSpeechLocale } from './speechConfig';

export interface SpeakableOutputResult {
  text: string;
  speechLocale: string;
  hasEvidence: boolean;
}

const RAW_URL_REGEX = /(?:https?:\/\/|www\.)\S+/gi;
const CODE_FENCE_REGEX = /```[\s\S]*?```/g;
const JSON_OBJECT_REGEX = /\{[^{}]*"[^"]+"\s*:\s*[^{}]*\}/g;
const SOURCE_PAREN_REGEX =
  /\((?:Source support|Supporting source|Source|Extracted webpage|Search snippet|Official link|OpenRouter|Gemini|Scrapingdog)[^)]*\)/gi;
const PROVIDER_TOKEN_REGEX =
  /\b(?:OpenRouter|Scrapingdog|Gemini|Google AI Overview|evidence_bundle|retrieval_status|snippet_only_evidence|full_webpage|sufficient_evidence|insufficient_evidence)\b/gi;
const TIMESTAMP_REGEX = /\bChecked:\s*[^.!\n]+UTC\.?/gi;
const EVIDENCE_STATUS_LABELS_REGEX =
  /\b(?:Official information extracted|Official search snippet only|Conflicting official information|Insufficient evidence|Source unavailable|OFFICIAL EVIDENCE|SNIPPETS ONLY|INSUFFICIENT EVIDENCE|SOURCE UNAVAILABLE)\b[:.-]?\s*/gi;
const SECTION_PREFIX_REGEX = /(?:^|\s)[A-F]\.\s+(?=[A-Z])/g;
const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

/**
 * Strip raw URLs, code/JSON snippets, source metadata, provider/model tokens,
 * timestamps, and section prefixes so SpeechSynthesis reads only clear natural guidance.
 */
export function sanitizeForSpeech(text: string): string {
  return text
    .replace(CODE_FENCE_REGEX, ' ')
    .replace(JSON_OBJECT_REGEX, ' ')
    .replace(RAW_URL_REGEX, '')
    .replace(SOURCE_PAREN_REGEX, '')
    .replace(TIMESTAMP_REGEX, '')
    .replace(EVIDENCE_STATUS_LABELS_REGEX, '')
    .replace(PROVIDER_TOKEN_REGEX, '')
    .replace(SECTION_PREFIX_REGEX, ' ')
    .replace(/^DEMO MODE\s*[—-]\s*NOT LIVE:\s*/i, '')
    .replace(/[•|*_`#[\]{}]+/g, ' ')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+([.,!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function appendUniqueSentence(
  target: string[],
  seen: Set<string>,
  raw?: string | null
): void {
  if (!raw) return;
  const cleaned = sanitizeForSpeech(raw);
  if (!cleaned || cleaned.length < 3) return;
  const key = cleaned.toLowerCase();
  if (seen.has(key)) return;
  for (const existing of seen) {
    if (existing.includes(key) || (key.length > 24 && key.includes(existing))) {
      return;
    }
  }
  seen.add(key);
  const withPunctuation = /[.!?।॥]$/.test(cleaned) ? cleaned : `${cleaned}.`;
  target.push(withPunctuation);
}

function appendConciseOutcomeSpeech(options: {
  sentences: string[];
  seen: Set<string>;
  t: TranslationDictionary;
  isInsufficient: boolean;
  isPartial: boolean;
  hasEvidence: boolean;
  assistantMessage?: string | null;
  shortProblem?: string | null;
  outcomeSummary?: string | null;
  explanation?: string | null;
  clarificationQuestion?: string | null;
  warningText?: string | null;
  steps?: Array<{ title?: string; text: string }>;
  bundle?: EvidenceBundle | null;
}): void {
  const {
    sentences,
    seen,
    t,
    isInsufficient,
    isPartial,
    assistantMessage,
    shortProblem,
    outcomeSummary,
    explanation,
    clarificationQuestion,
    warningText,
    steps,
    bundle,
  } = options;

  // 1. Concise main answer / outcome (no section headings or technical status banners).
  const primaryOutcome =
    assistantMessage?.trim() ||
    outcomeSummary?.trim() ||
    explanation?.trim() ||
    shortProblem?.trim() ||
    '';

  if (isInsufficient && (!steps || steps.length === 0)) {
    appendUniqueSentence(
      sentences,
      seen,
      primaryOutcome || t.voice.output.evidenceInsufficientLabel
    );
    if (clarificationQuestion) {
      appendUniqueSentence(sentences, seen, clarificationQuestion);
    }
  } else {
    if (
      shortProblem &&
      primaryOutcome &&
      !primaryOutcome.toLowerCase().includes(shortProblem.toLowerCase().slice(0, 28))
    ) {
      appendUniqueSentence(sentences, seen, shortProblem);
    }
    appendUniqueSentence(sentences, seen, primaryOutcome);

    if (
      isPartial &&
      primaryOutcome &&
      !/preview|snippet|झलक|conflicting|अंतर|farq/i.test(primaryOutcome)
    ) {
      appendUniqueSentence(sentences, seen, t.voice.output.evidencePartialLabel);
    }
  }

  // 2. Recommended next actions (2-4 concise steps only; no source names or raw URLs).
  if (steps && steps.length > 0) {
    const stepList = steps
      .slice(0, 4)
      .map((step, idx) => {
        const cleanBody = sanitizeForSpeech(step.text);
        if (!cleanBody) return '';
        const cleanTitle = step.title ? sanitizeForSpeech(step.title) : '';
        if (
          cleanTitle &&
          !cleanBody.toLowerCase().startsWith(cleanTitle.toLowerCase())
        ) {
          return `${idx + 1}. ${cleanTitle}. ${cleanBody}`;
        }
        return `${idx + 1}. ${cleanBody}`;
      })
      .filter(Boolean);

    if (stepList.length > 0) {
      appendUniqueSentence(sentences, seen, stepList.join(' '));
    }
  } else if (!isInsufficient && bundle && bundle.webpage_evidence.length > 0) {
    const primaryPage = bundle.webpage_evidence[0];
    if (primaryPage.instructions && primaryPage.instructions.length > 0) {
      const pageSteps = primaryPage.instructions
        .slice(0, 3)
        .map((item, idx) => `${idx + 1}. ${sanitizeForSpeech(item)}`)
        .filter(Boolean);
      if (pageSteps.length > 0) {
        appendUniqueSentence(sentences, seen, pageSteps.join(' '));
      }
    }
  }

  // 3. Essential safety warning when relevant (concise, non-repetitive).
  const candidateWarning =
    bundle?.privacy_warnings?.[0] || warningText || t.hero.safetyNote;
  if (candidateWarning) {
    appendUniqueSentence(sentences, seen, candidateWarning);
  }
}

/**
 * Convert a RescueApiResponse into concise, natural speakable text containing ONLY:
 * 1. The concise main answer/outcome.
 * 2. Recommended next actions.
 * 3. Essential safety warning when relevant.
 * Excludes section headings, evidence status labels, raw URLs, timestamps, provider/model names, and source metadata.
 */
export function buildSpeakableResponseText(
  response: RescueApiResponse,
  uiLanguage: UiLanguage,
  t: TranslationDictionary
): SpeakableOutputResult {
  const sentences: string[] = [];
  const seen = new Set<string>();
  const bundle = response.evidence_bundle ?? null;
  const sr = response.structured_rescue ?? null;

  const hasWebpageEvidence = Boolean(bundle && bundle.webpage_evidence.length > 0);
  const hasSnippetEvidence = Boolean(bundle && bundle.search_snippets.length > 0);
  const hasEvidence = hasWebpageEvidence || hasSnippetEvidence;

  const isInsufficient =
    (bundle !== null &&
      (bundle.retrieval_status === 'no_search_results' ||
        bundle.retrieval_status === 'insufficient_evidence' ||
        bundle.retrieval_status === 'extraction_failed' ||
        bundle.retrieval_status === 'search_failed')) ||
    response.verification_status === 'unconfirmed' ||
    (!hasEvidence &&
      response.checklist.length === 0 &&
      !response.demo_mode &&
      (!sr || sr.recommended_steps.length === 0));

  const isPartial =
    !isInsufficient &&
    ((bundle !== null &&
      (bundle.retrieval_status === 'snippet_only_evidence' ||
        bundle.retrieval_status === 'conflicting_evidence')) ||
      (!hasWebpageEvidence && hasSnippetEvidence) ||
      response.verification_status === 'partial');

  const conciseSteps: Array<{ title?: string; text: string }> =
    sr && sr.recommended_steps.length > 0
      ? sr.recommended_steps.slice(0, 4).map((step) => ({
          title: step.title,
          text: step.instruction,
        }))
      : response.checklist.slice(0, 4).map((item) => ({
          title: item.title,
          text: item.description,
        }));

  const essentialWarning = sr?.warnings_and_precautions.items[0] || response.warning_text || null;

  appendConciseOutcomeSpeech({
    sentences,
    seen,
    t,
    isInsufficient,
    isPartial,
    hasEvidence,
    assistantMessage: response.assistant_message,
    shortProblem: sr?.problem_identified.short_explanation ?? null,
    outcomeSummary: sr?.evidence_summary.what_sources_confirm ?? null,
    explanation: response.explanation,
    clarificationQuestion: sr?.evidence_status.clarification_questions[0] ?? null,
    warningText: essentialWarning,
    steps: conciseSteps,
    bundle,
  });

  const combined = sentences.join(' ').trim();

  let speechLocale = getSpeechLocale(uiLanguage);
  if (
    uiLanguage === 'en' &&
    response.response_language === 'hi' &&
    DEVANAGARI_REGEX.test(combined)
  ) {
    speechLocale = 'hi-IN';
  }

  return {
    text: combined,
    speechLocale,
    hasEvidence,
  };
}

/**
 * Convert displayed WorkspaceStateContent (e.g., preview/sample card states before an API call)
 * into the exact same concise outcome + action steps + safety warning format.
 */
export function buildSpeakableWorkspaceContentText(
  content: WorkspaceStateContent,
  uiLanguage: UiLanguage,
  t: TranslationDictionary
): SpeakableOutputResult {
  const sentences: string[] = [];
  const seen = new Set<string>();
  const bundle = content.evidenceBundle ?? null;
  const sr = content.structuredRescue ?? null;
  const hasEvidence =
    Boolean(
      bundle && (bundle.webpage_evidence.length > 0 || bundle.search_snippets.length > 0)
    ) || content.sources.length > 0;

  const isInsufficient = content.state === 'unconfirmed' || content.state === 'error';
  const isPartial = content.state === 'partial';

  const conciseSteps: Array<{ title?: string; text: string }> =
    sr && sr.recommended_steps.length > 0
      ? sr.recommended_steps.slice(0, 4).map((step) => ({
          title: step.title,
          text: step.instruction,
        }))
      : content.checklist.slice(0, 4).map((item) => ({
          title: item.title,
          text: item.description,
        }));

  appendConciseOutcomeSpeech({
    sentences,
    seen,
    t,
    isInsufficient,
    isPartial,
    hasEvidence,
    assistantMessage: content.explanation,
    shortProblem: sr?.problem_identified.short_explanation ?? null,
    outcomeSummary: sr?.evidence_summary.what_sources_confirm ?? null,
    explanation: content.explanation,
    clarificationQuestion: sr?.evidence_status.clarification_questions[0] ?? null,
    warningText: sr?.warnings_and_precautions.items[0] || content.warningText,
    steps: conciseSteps,
    bundle,
  });

  return {
    text: sentences.join(' ').trim(),
    speechLocale: getSpeechLocale(uiLanguage),
    hasEvidence,
  };
}
