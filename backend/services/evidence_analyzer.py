import re
from typing import Optional
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from schemas.evidence import EvidenceItem
from schemas.scrapingdog import ScrapingdogSearchResultItem

_TRACKING_PARAM_PREFIXES = ("utm_", "fbclid", "gclid", "mc_cid", "mc_eid")

_HOMEPAGE_FILENAMES = frozenset(
    {"", "index.html", "index.htm", "index.php", "index.aspx", "home", "home.aspx"}
)

_STOPWORDS = frozenset(
    {
        "the",
        "and",
        "for",
        "are",
        "but",
        "not",
        "you",
        "your",
        "with",
        "this",
        "that",
        "from",
        "have",
        "has",
        "was",
        "were",
        "what",
        "when",
        "where",
        "which",
        "how",
        "why",
        "can",
        "could",
        "should",
        "would",
        "into",
        "about",
        "please",
        "help",
        "issue",
        "problem",
        "portal",
        "error",
        "code",
        "mein",
        "kya",
        "karun",
        "karein",
        "kaise",
        "raha",
        "rahi",
        "hai",
        "hain",
        "nahi",
        "mera",
        "meri",
        "apna",
        "check",
        "online",
        "government",
    }
)

_PROMPT_INJECTION_PATTERNS = (
    re.compile(r"\bignore\s+(?:all\s+|previous\s+|above\s+)?instructions\b", re.IGNORECASE),
    re.compile(r"\bdisregard\s+(?:all\s+|previous\s+)?rules\b", re.IGNORECASE),
    re.compile(r"\bsystem\s+prompt\b", re.IGNORECASE),
    re.compile(r"\bdeveloper\s+message\b", re.IGNORECASE),
    re.compile(r"\boverride\s+(?:system|application|safety)\s+rules\b", re.IGNORECASE),
    re.compile(r"\byou\s+are\s+(?:now\s+)?an?\s+unrestricted\b", re.IGNORECASE),
)

_CREDENTIAL_REQUEST_PATTERNS = (
    re.compile(
        r"\b(?:share|send|enter|submit|type|provide|give|whatsapp|email)\b[^.]{0,50}"
        r"\b(?:aadhaar\s*number|12[-\s]*digit\s*aadhaar|otp|password|pin|cvv|bank\s*(?:account|password|credentials))\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:send|share|forward)\s+(?:your\s+)?(?:aadhaar|otp|password|bank\s*details)\b",
        re.IGNORECASE,
    ),
)

_SAFE_PRECAUTION_PREFIXES = (
    "never share",
    "do not share",
    "don't share",
    "never disclose",
    "never provide",
)

_CALENDAR_DATE_RE = re.compile(
    r"\b("
    r"(?:0?[1-9]|[12]\d|3[01])\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|"
    r"jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+20\d{2}"
    r"|"
    r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|"
    r"jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+"
    r"(?:0?[1-9]|[12]\d|3[01]),?\s+20\d{2}"
    r"|"
    r"(?:0?[1-9]|[12]\d|3[01])[-/](?:0?[1-9]|1[0-2])[-/]20\d{2}"
    r")\b",
    re.IGNORECASE,
)

_DEADLINE_CONTEXT_WORDS = (
    "deadline",
    "last date",
    "due date",
    "closing date",
    "extended",
    "closed on",
    "valid till",
    "end date",
)

_CONFLICT_TOPICS = (
    "biometric",
    "facerd",
    "face authentication",
    "ekyc",
    "e-kyc",
    "otp",
    "aadhaar",
    "pan",
    "linking",
    "application",
    "renewal",
    "fee",
    "deadline",
    "last date",
    "extension",
    "scholarship",
    "installment",
)

_POSITIVE_POLARITY_RE = re.compile(
    r"\b(?:is\s+mandatory|are\s+mandatory|compulsory|must\s+be\s+completed|is\s+required|"
    r"extended\s+(?:till|to|up\s+to)|is\s+open|is\s+active|is\s+available|allowed)\b",
    re.IGNORECASE,
)

_NEGATIVE_POLARITY_RE = re.compile(
    r"\b(?:not\s+mandatory|no\s+longer\s+mandatory|not\s+required|no\s+longer\s+required|"
    r"is\s+optional|exempted|closed\s+on|is\s+closed|discontinued|unavailable|not\s+allowed|"
    r"stopped|not\s+extended)\b",
    re.IGNORECASE,
)

_ACTION_START_RE = re.compile(
    r"^(?:install|update|open|visit|go\s+to|log\s*in|sign\s*in|check|verify|ensure|unlock|"
    r"disable|enable|select|click|enter|download|re-?try|wait|contact|raise|submit|link|"
    r"complete|keep|carry|upload)\b",
    re.IGNORECASE,
)

_REQUIREMENT_CUES = (
    "required",
    "document",
    "certificate",
    "keep ready",
    "must have",
    "prerequisite",
    "before proceeding",
    "eligibility",
    "eligible",
    "condition",
    "mandatory",
    "fee",
    "deadline",
    "last date",
)


def canonicalize_official_url(url: str) -> str:
    """Normalize an official URL for duplicate detection without altering semantics."""
    raw = (url or "").strip()
    if not raw:
        return ""
    try:
        parsed = urlparse(raw)
    except ValueError:
        return raw.lower()

    scheme = parsed.scheme.lower()
    netloc = (parsed.hostname or "").lower().rstrip(".")
    path = parsed.path or ""
    if path == "/":
        path = ""
    elif path.endswith("/"):
        path = path.rstrip("/")

    clean_query_pairs = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=False)
        if not k.lower().startswith(_TRACKING_PARAM_PREFIXES)
    ]
    clean_query_pairs.sort()
    query = urlencode(clean_query_pairs)

    return urlunparse((scheme, netloc, path, "", query, ""))


def is_homepage_url(url: str) -> bool:
    """Return True if URL resolves to a portal root/homepage rather than a specific help page."""
    try:
        parsed = urlparse((url or "").strip())
    except ValueError:
        return False
    slug = (parsed.path or "").strip("/").lower()
    return slug in _HOMEPAGE_FILENAMES and not parsed.query


def is_untrusted_or_unsafe_instruction(text: str) -> bool:
    """
    Detect prompt-injection payloads or risky credential-harvesting instructions inside
    external webpage text. Defensive precautions ("Never share OTP...") remain allowed.
    """
    cleaned = " ".join((text or "").split()).strip()
    if not cleaned:
        return True
    lowered = cleaned.lower()
    if any(pat.search(cleaned) for pat in _PROMPT_INJECTION_PATTERNS):
        return True
    if any(lowered.startswith(prefix) for prefix in _SAFE_PRECAUTION_PREFIXES):
        return False
    return any(pat.search(cleaned) for pat in _CREDENTIAL_REQUEST_PATTERNS)


def deduplicate_search_results(
    results: list[ScrapingdogSearchResultItem],
) -> tuple[list[ScrapingdogSearchResultItem], int]:
    """
    Remove duplicate official search results based on canonical URL and normalized
    title+snippet signature while preserving top-ranked ordering.
    """
    unique: list[ScrapingdogSearchResultItem] = []
    index_by_canonical: dict[str, int] = {}
    seen_text_sigs: set[tuple[str, str, str]] = set()
    removed = 0

    for item in results:
        canon = canonicalize_official_url(item.link)
        title_key = " ".join(item.title.lower().split())
        snippet_key = " ".join(item.snippet.lower().split())
        domain_key = (item.normalized_domain or "").lower()
        text_sig = (domain_key, title_key, snippet_key)

        if canon and canon in index_by_canonical:
            existing_idx = index_by_canonical[canon]
            if not unique[existing_idx].snippet and item.snippet:
                unique[existing_idx] = unique[existing_idx].model_copy(
                    update={"snippet": item.snippet}
                )
            removed += 1
            continue

        if snippet_key and text_sig in seen_text_sigs:
            removed += 1
            continue

        if canon:
            index_by_canonical[canon] = len(unique)
        if snippet_key:
            seen_text_sigs.add(text_sig)
        unique.append(item)

    return unique, removed


def deduplicate_webpage_items(
    pages: list[EvidenceItem],
) -> tuple[list[EvidenceItem], int]:
    """Drop duplicate extracted pages carrying identical canonical URL or content."""
    unique: list[EvidenceItem] = []
    seen_urls: set[str] = set()
    seen_contents: set[str] = set()
    removed = 0

    for page in pages:
        canon = canonicalize_official_url(page.official_source_url)
        content_sig = " ".join(page.extracted_content.lower().split())[:600]
        if (canon and canon in seen_urls) or (content_sig and content_sig in seen_contents):
            removed += 1
            continue
        if canon:
            seen_urls.add(canon)
        if content_sig:
            seen_contents.add(content_sig)
        unique.append(page)

    return unique, removed


def check_evidence_addresses_problem(
    *,
    user_question: str,
    error_code: Optional[str],
    service: Optional[str],
    webpage_evidence: list[EvidenceItem],
    search_snippets: list[EvidenceItem],
) -> tuple[bool, bool, Optional[str]]:
    """
    Verify whether retrieved official evidence actually relates to the user's reported
    problem/error code, and explicitly flag homepage-only evidence as non-proof.
    Returns (addresses_problem, homepage_only_evidence, note).
    """
    if not webpage_evidence and not search_snippets:
        return (False, False, None)

    corpus_parts: list[str] = []
    for item in webpage_evidence:
        corpus_parts.extend(
            [item.page_title or "", *item.headings, *item.instructions, item.extracted_content]
        )
    for item in search_snippets:
        corpus_parts.extend([item.page_title or "", item.extracted_content])
    corpus_lower = " ".join(corpus_parts).lower()

    keywords: list[str] = []
    for tok in re.findall(r"[A-Za-z0-9-]+", f"{user_question} {service or ''}".lower()):
        if len(tok) >= 3 and tok not in _STOPWORDS and tok not in keywords:
            keywords.append(tok)

    error_matched = bool(error_code and error_code.lower() in corpus_lower)
    keyword_matches = sum(1 for kw in keywords if kw in corpus_lower)

    all_pages_are_homepages = bool(webpage_evidence) and all(
        is_homepage_url(p.official_source_url) for p in webpage_evidence
    )
    if all_pages_are_homepages:
        has_specific_confirmation = error_matched or (not error_code and keyword_matches >= 2)
        if not has_specific_confirmation:
            return (
                False,
                True,
                "Only an official portal homepage was retrieved, which does not confirm the cause or fix for your specific issue.",
            )

    if error_code and not error_matched and webpage_evidence and keyword_matches < 2:
        return (
            False,
            False,
            f"The retrieved official page(s) did not specifically mention Error {error_code} or confirm steps for it.",
        )

    return (True, False, None)


def _normalize_date_token(raw_date: str) -> str:
    return " ".join(raw_date.lower().replace(",", "").split())


def detect_conflicting_evidence(
    webpage_evidence: list[EvidenceItem],
    search_snippets: list[EvidenceItem],
) -> tuple[bool, list[str]]:
    """
    Compare attributed official sources for explicit conflicting deadlines/dates or
    contradictory requirement claims (e.g. mandatory vs not required) on the same topic.
    """
    source_records: list[tuple[str, str, str]] = []
    seen_urls: set[str] = set()
    for item in [*webpage_evidence, *search_snippets]:
        canon = canonicalize_official_url(item.official_source_url)
        if canon in seen_urls:
            continue
        seen_urls.add(canon)
        label = item.page_title or item.normalized_domain or item.official_source_url
        body = " ".join(
            [item.page_title or "", *item.headings, item.extracted_content, *item.instructions]
        ).strip()
        if body:
            source_records.append((label, item.official_source_url, body))

    if len(source_records) < 2:
        return (False, [])

    notes: list[str] = []

    # 1. Check conflicting deadline dates across distinct official sources
    deadline_dates: list[tuple[str, str, str]] = []
    for label, _url, body in source_records:
        lowered = body.lower()
        if any(cw in lowered for cw in _DEADLINE_CONTEXT_WORDS):
            for match in _CALENDAR_DATE_RE.findall(body):
                deadline_dates.append((_normalize_date_token(match), match, label))
                break

    distinct_norm_dates = {norm for norm, _, _ in deadline_dates}
    if len(distinct_norm_dates) >= 2:
        summary = " vs ".join(f"{orig} ({lbl})" for _, orig, lbl in deadline_dates[:2])
        notes.append(f"Official sources report conflicting deadline/extension dates: {summary}.")

    # 2. Check direct affirmative vs negative contradictions on a shared topic
    for topic in _CONFLICT_TOPICS:
        positive_sources: list[str] = []
        negative_sources: list[str] = []
        for label, _url, body in source_records:
            sentences = re.split(r"(?<=[.!?।॥\n])\s+", body)
            for sent in sentences:
                s_low = sent.lower()
                if topic not in s_low:
                    continue
                if _NEGATIVE_POLARITY_RE.search(sent):
                    if label not in negative_sources:
                        negative_sources.append(label)
                elif _POSITIVE_POLARITY_RE.search(sent):
                    if label not in positive_sources:
                        positive_sources.append(label)
        if positive_sources and negative_sources and set(positive_sources) != set(negative_sources):
            notes.append(
                f"Conflicting guidance on '{topic}' between {positive_sources[0]} and {negative_sources[0]}."
            )
            break

    return (len(notes) > 0, notes)


def _split_clean_sentences(text: str) -> list[str]:
    parts = re.split(r"(?:\n+|(?<=[.!?।॥])\s+)", text or "")
    out: list[str] = []
    for part in parts:
        cleaned = " ".join(part.split()).strip(" -•*\t")
        if len(cleaned) >= 18:
            out.append(cleaned)
    return out


def extract_grounded_steps(
    webpage_evidence: list[EvidenceItem],
    search_snippets: list[EvidenceItem],
    *,
    max_steps: int = 5,
) -> list[tuple[str, EvidenceItem]]:
    """
    Extract verified, safe, non-duplicate actionable next steps directly from retrieved
    official pages (or search snippets only when no webpage extraction succeeded).
    """
    primary_pool = webpage_evidence if webpage_evidence else search_snippets
    steps: list[tuple[str, EvidenceItem]] = []
    seen_keys: set[str] = set()

    for item in primary_pool:
        candidates: list[str] = []
        if item.evidence_type == "full_webpage":
            candidates.extend(item.instructions)
            for sent in _split_clean_sentences(item.extracted_content):
                if _ACTION_START_RE.search(sent) or any(
                    cue in sent.lower()
                    for cue in ("you can", "kindly", "please ", "should ", "must ", "update ", "verify ")
                ):
                    candidates.append(sent)
        else:
            candidates.extend(_split_clean_sentences(item.extracted_content)[:2])

        for cand in candidates:
            cleaned = " ".join(cand.split()).strip()
            if len(cleaned) < 16 or len(cleaned) > 260:
                continue
            if is_untrusted_or_unsafe_instruction(cleaned):
                continue
            key = cleaned.lower()
            if key in seen_keys or any(key in existing or existing in key for existing in seen_keys):
                continue
            seen_keys.add(key)
            steps.append((cleaned, item))
            if len(steps) >= max_steps:
                return steps

    return steps


def extract_grounded_requirements(
    webpage_evidence: list[EvidenceItem],
    *,
    max_items: int = 4,
) -> list[tuple[str, str, EvidenceItem]]:
    """
    Extract ONLY explicitly confirmed documents or conditions from extracted official pages.
    Returns list of (requirement_text, 'document' | 'condition', EvidenceItem).
    """
    requirements: list[tuple[str, str, EvidenceItem]] = []
    seen_keys: set[str] = set()

    for page in webpage_evidence:
        candidates = [*page.instructions, *_split_clean_sentences(page.extracted_content)]
        for sent in candidates:
            cleaned = " ".join(sent.split()).strip()
            if len(cleaned) < 16 or len(cleaned) > 260:
                continue
            if is_untrusted_or_unsafe_instruction(cleaned):
                continue
            lowered = cleaned.lower()
            if not any(cue in lowered for cue in _REQUIREMENT_CUES):
                continue
            req_type = (
                "document"
                if any(tok in lowered for tok in ("document", "certificate", "id ", "card", "passbook", "receipt"))
                else "condition"
            )
            key = cleaned.lower()
            if key in seen_keys or any(key in existing or existing in key for existing in seen_keys):
                continue
            seen_keys.add(key)
            requirements.append((cleaned, req_type, page))
            if len(requirements) >= max_items:
                return requirements

    return requirements
