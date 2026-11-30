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
const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

/**
 * Strip raw URLs, code/JSON snippets, and redundant markup so SpeechSynthesis reads
 * natural sentences rather than spelling out URLs or technical tokens. Never adds claims.
 */
export function sanitizeForSpeech(text: string): string {
  return text
    .replace(CODE_FENCE_REGEX, ' ')
    .replace(JSON_OBJECT_REGEX, ' ')
    .replace(RAW_URL_REGEX, '')
    .replace(/^DEMO MODE\s*[—-]\s*NOT LIVE:\s*/i, '')
    .replace(/[•|*_`#[\]{}]+/g, ' ')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function appendUniqueSentence(target: string[], seen: Set<string>, raw?: string | null): void {
  if (!raw) return;
  const cleaned = sanitizeForSpeech(raw);
  if (!cleaned) return;
  const key = cleaned.toLowerCase();
  if (seen.has(key)) return;
  for (const existing of seen) {
    if (existing.includes(key)) return;
  }
  seen.add(key);
  const withPunctuation = /[.!?।॥]$/.test(cleaned) ? cleaned : `${cleaned}.`;
  target.push(withPunctuation);
}

function appendGroundedParts(options: {
  sentences: string[];
  seen: Set<string>;
  t: TranslationDictionary;
  demoMode: boolean;
  evidenceOnly: boolean;
  isInsufficient: boolean;
  isPartial: boolean;
  hasEvidence: boolean;
  detectedPortal?: string | null;
  detectedErrorCode?: string | null;
  title?: string;
  likelyCause?: string | null;
  assistantMessage?: string | null;
  explanation?: string | null;
  warningText?: string | null;
  limitations?: string[];
  checklist?: Array<{ title: string; description: string }>;
  bundle?: EvidenceBundle | null;
}): void {
  const {
    sentences,
    seen,
    t,
    demoMode,
    evidenceOnly,
    isInsufficient,
    isPartial,
    hasEvidence,
    detectedPortal,
    detectedErrorCode,
    title,
    likelyCause,
    assistantMessage,
    explanation,
    warningText,
    limitations,
    checklist,
    bundle,
  } = options;
  const vo = t.voice.output;
  const rc = t.workspace.resultCard;

  // 1. Honest mode & evidence sufficiency status
  if (demoMode) {
    appendUniqueSentence(sentences, seen, t.workspace.banners.demoNotice);
  } else if (evidenceOnly) {
    appendUniqueSentence(sentences, seen, t.workspace.banners.evidenceOnlyNotice);
  }

  if (isInsufficient) {
    appendUniqueSentence(sentences, seen, vo.evidenceInsufficientLabel);
  } else if (isPartial) {
    appendUniqueSentence(sentences, seen, vo.evidencePartialLabel);
  } else if (hasEvidence || (checklist && checklist.length > 0)) {
    appendUniqueSentence(sentences, seen, vo.evidenceSufficientLabel);
  }

  // 2. Identified issue
  const problemBits: string[] = [];
  if (detectedPortal) {
    problemBits.push(`${rc.portalPillPrefix}: ${detectedPortal}`);
  }
  if (detectedErrorCode) {
    problemBits.push(`${rc.errorPillPrefix} ${detectedErrorCode}`);
  }
  if (title) {
    problemBits.push(title);
  }
  if (likelyCause) {
    problemBits.push(likelyCause);
  }
  if (problemBits.length > 0) {
    appendUniqueSentence(sentences, seen, `${vo.problemPrefix}: ${problemBits.join('. ')}`);
  }

  // 3. Available solution / recommended next steps vs explicit insufficiency
  if (isInsufficient && (!checklist || checklist.length === 0)) {
    appendUniqueSentence(sentences, seen, rc.insufficientEvidenceHeading);
    appendUniqueSentence(
      sentences,
      seen,
      bundle?.status_message || assistantMessage || explanation
    );
  } else if (checklist && checklist.length > 0) {
    appendUniqueSentence(sentences, seen, assistantMessage || explanation);
    appendUniqueSentence(
      sentences,
      seen,
      `${vo.solutionPrefix}: ${checklist
        .slice(0, 5)
        .map((step, idx) => `${idx + 1}. ${step.title}. ${step.description}`)
        .join(' ')}`
    );
  } else if (bundle && bundle.webpage_evidence.length > 0) {
    const primaryPage = bundle.webpage_evidence[0];
    appendUniqueSentence(sentences, seen, assistantMessage);
    appendUniqueSentence(
      sentences,
      seen,
      `${vo.solutionPrefix}: ${rc.extractedWebpageHeading} (${
        primaryPage.page_title || primaryPage.normalized_domain || ''
      })`
    );
    if (primaryPage.instructions && primaryPage.instructions.length > 0) {
      appendUniqueSentence(
        sentences,
        seen,
        primaryPage.instructions
          .slice(0, 4)
          .map((item, idx) => `${idx + 1}. ${item}`)
          .join(' ')
      );
    } else if (primaryPage.extracted_content) {
      appendUniqueSentence(sentences, seen, primaryPage.extracted_content.slice(0, 450));
    }
  } else if (bundle && bundle.search_snippets.length > 0) {
    const primarySnippet = bundle.search_snippets[0];
    appendUniqueSentence(sentences, seen, assistantMessage);
    appendUniqueSentence(sentences, seen, `${vo.solutionPrefix}: ${rc.snippetsOnlyHint}`);
    appendUniqueSentence(
      sentences,
      seen,
      `${primarySnippet.page_title || primarySnippet.normalized_domain || ''}: ${primarySnippet.extracted_content.slice(0, 320)}`
    );
  } else {
    appendUniqueSentence(sentences, seen, assistantMessage || explanation);
  }

  // 4. Warnings, precautions, and key limitations
  const warningSegments: string[] = [];
  if (bundle?.privacy_warnings?.length) {
    warningSegments.push(...bundle.privacy_warnings);
  }
  if (warningText) {
    warningSegments.push(warningText);
  }
  if (limitations?.length && (isInsufficient || isPartial)) {
    warningSegments.push(...limitations.slice(0, 1));
  }
  if (warningSegments.length > 0) {
    appendUniqueSentence(
      sentences,
      seen,
      `${vo.warningsPrefix}: ${warningSegments.join(' ')}`
    );
  }
  appendUniqueSentence(sentences, seen, t.hero.safetyNote);
}

/**
 * Convert an actual RescueApiResponse into grounded speakable text for SpeechSynthesis.
 * Strictly preserves Evidence-Only safety: never invents advice, excludes raw URLs/JSON,
 * deduplicates repeated phrasing, and announces clearly when reliable evidence is missing.
 */
export function buildSpeakableResponseText(
  response: RescueApiResponse,
  uiLanguage: UiLanguage,
  t: TranslationDictionary
): SpeakableOutputResult {
  const sentences: string[] = [];
  const seen = new Set<string>();
  const bundle = response.evidence_bundle ?? null;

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
    (!hasEvidence && response.checklist.length === 0 && !response.demo_mode);

  const isPartial =
    !isInsufficient &&
    ((bundle !== null && bundle.retrieval_status === 'snippet_only_evidence') ||
      (!hasWebpageEvidence && hasSnippetEvidence) ||
      response.verification_status === 'partial');

  appendGroundedParts({
    sentences,
    seen,
    t,
    demoMode: response.demo_mode,
    evidenceOnly: Boolean(response.evidence_only),
    isInsufficient,
    isPartial,
    hasEvidence,
    detectedPortal: response.detected_portal,
    detectedErrorCode: response.detected_error_code,
    title: response.title,
    likelyCause: response.likely_cause,
    assistantMessage: response.assistant_message,
    explanation: response.explanation,
    warningText: response.warning_text,
    limitations: response.limitations,
    checklist: response.checklist,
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
 * into grounded speakable text for manual Listen playback.
 */
export function buildSpeakableWorkspaceContentText(
  content: WorkspaceStateContent,
  uiLanguage: UiLanguage,
  t: TranslationDictionary
): SpeakableOutputResult {
  const sentences: string[] = [];
  const seen = new Set<string>();
  const bundle = content.evidenceBundle ?? null;
  const hasEvidence =
    Boolean(bundle && (bundle.webpage_evidence.length > 0 || bundle.search_snippets.length > 0)) ||
    content.sources.length > 0;

  const isInsufficient = content.state === 'unconfirmed' || content.state === 'error';
  const isPartial = content.state === 'partial';

  appendGroundedParts({
    sentences,
    seen,
    t,
    demoMode: content.demoMode ?? true,
    evidenceOnly: Boolean(content.evidenceOnly),
    isInsufficient,
    isPartial,
    hasEvidence,
    detectedPortal: content.detectedPortal,
    detectedErrorCode: content.detectedErrorCode,
    title: content.title,
    explanation: content.explanation,
    warningText: content.warningText,
    limitations: content.limitations,
    checklist: content.checklist,
    bundle,
  });

  return {
    text: sentences.join(' ').trim(),
    speechLocale: getSpeechLocale(uiLanguage),
    hasEvidence,
  };
}
