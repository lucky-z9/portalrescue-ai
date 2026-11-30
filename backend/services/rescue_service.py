from datetime import datetime, timezone
import re
from typing import Any, Callable, Optional

import httpx

from knowledge.privacy import PRIVACY_NOTICE
from knowledge.query_planner import (
    QueryContextInput,
    SearchIntentPlan,
    build_search_intent,
)
from knowledge.source_validator import validate_official_url
from schemas.evidence import EvidenceBundle
from schemas.gemini import GeminiRescuePlan
from schemas.rescue import (
    ChecklistStepSchema,
    LanguageCode,
    OfficialSourceSchema,
    RescueRequest,
    RescueResponse,
    TimelineStepSchema,
    TimelineStepStatus,
)
from services.evidence_pipeline import build_evidence_bundle
from services.gemini_service import (
    GeminiServiceError,
    is_gemini_enabled,
    synthesize_rescue_plan,
)
from services.scrapingdog_service import ScrapingdogServiceError

DEVANAGARI_PATTERN = re.compile(r"[\u0900-\u097F]")
HINGLISH_PATTERN = re.compile(
    r"\b(kya|aa raha|karun|hai|nahi|kaise|mein|kahan|kyun|mera|apna)\b",
    re.IGNORECASE,
)

NSP_ERROR_904_SAMPLE_QUERY = (
    "NSP mein face authentication error 904 aa raha hai. Kya karun?"
)


def detect_language(text: str) -> LanguageCode:
    """Detect whether text is Devanagari Hindi, Hinglish, or English."""
    if DEVANAGARI_PATTERN.search(text):
        return "hi"
    if HINGLISH_PATTERN.search(text):
        return "hinglish"
    return "en"


def is_nsp_error_904_example(question: str) -> bool:
    """Match only the NSP Error 904 illustrative demo example."""
    normalized = question.strip().lower()
    if normalized == NSP_ERROR_904_SAMPLE_QUERY.lower():
        return True
    has_nsp = (
        "nsp" in normalized
        or "national scholarship" in normalized
        or "एनएसपी" in normalized
    )
    has_904_or_face = (
        "904" in normalized
        or "face auth" in normalized
        or "face authentication" in normalized
        or "फेस ऑथेंटिकेशन" in normalized
    )
    return has_nsp and has_904_or_face


def are_live_integrations_configured() -> bool:
    """Return True when both Scrapingdog and Gemini keys are configured."""
    try:
        _get_scrapingdog_key()
    except Exception:
        return False
    return is_gemini_configured()


def _build_nsp_demo_response(
    intent: SearchIntentPlan,
    detected_language: LanguageCode,
    response_language: LanguageCode,
) -> RescueResponse:
    """Build clearly labeled DEMO MODE preview response for the NSP Error 904 sample."""
    explanation_by_lang: dict[LanguageCode, tuple[str, str, str]] = {
        "hi": (
            "व्याख्या (हिंदी - डेमो पूर्वावलोकन)",
            "यह एक DEMO MODE उदाहरण है। NSP OTR फेस ऑथेंटिकेशन में Error 904 तब आ सकता है जब AadhaarFaceRD ऐप पुराना हो या आधार बायोमेट्रिक लॉक चालू हो। नीचे दिए गए सैंपल चरण देखें।",
            "DEMO MODE — NOT LIVE: नीचे NSP Error 904 का सैंपल रेस्क्यू प्लान दिखाया गया है।",
        ),
        "hinglish": (
            "Explanation (Hinglish · Demo Preview)",
            "Yeh ek DEMO MODE example hai. NSP OTR face authentication mein Error 904 tab aata hai jab phone mein AadhaarFaceRD app purana ho ya Aadhaar biometric lock on ho. Niche diye gaye sample steps dekhein.",
            "DEMO MODE — NOT LIVE: Mainne NSP Error 904 ka illustrative sample rescue plan load kiya hai.",
        ),
        "en": (
            "Explanation (English · Demo Preview)",
            "This is a DEMO MODE example. Error 904 during NSP OTR face authentication commonly occurs when the AadhaarFaceRD app is outdated or Aadhaar biometrics are locked. Review the sample steps below.",
            "DEMO MODE — NOT LIVE: Loaded the illustrative NSP Error 904 sample rescue plan.",
        ),
    }

    heading, explanation, assistant_message = explanation_by_lang[response_language]

    sample_url = "https://scholarships.gov.in/"
    validation = validate_official_url(sample_url, portal_id="nsp")
    sources = (
        [
            OfficialSourceSchema(
                title="NSP OTR & Face Authentication FAQ (Illustrative Sample)",
                domain=validation.normalized_domain or "scholarships.gov.in",
                url=sample_url,
                meta="scholarships.gov.in · Illustrative sample reference (DEMO MODE — not live)",
                mobile_meta="scholarships.gov.in · Demo sample (not live)",
            )
        ]
        if validation.is_valid
        else []
    )

    warning_text = (
        f"DEMO MODE — NOT LIVE: {' '.join(intent.privacy_warnings)}"
        if intent.privacy_warnings
        else f"DEMO MODE — NOT LIVE: {PRIVACY_NOTICE}"
    )

    planned_query_display = (
        intent.planned_queries[0]
        if intent.planned_queries
        else '"NSP OTR face authentication error 904" (demo)'
    )

    return RescueResponse(
        demo_mode=True,
        demo_notice="DEMO MODE — NOT LIVE",
        is_sample_match=True,
        query=intent.original_question,
        detected_language=detected_language,
        response_language=response_language,
        verification_status="preview",
        verification_label="PREVIEW",
        title="Sample guidance preview (NSP Error 904)",
        explanation_heading=heading,
        explanation=explanation,
        assistant_message=assistant_message,
        timeline_timestamp="DEMO MODE · Not live",
        timeline_steps=[
            TimelineStepSchema(
                id="t1",
                title="1. Understanding user query",
                detail=f"MVP Portal: {intent.portal_name or 'NSP'} · {detected_language}",
                status="done",
            ),
            TimelineStepSchema(
                id="t2",
                title="2. Planning search queries",
                detail=planned_query_display,
                is_mono_detail=True,
                status="done",
            ),
            TimelineStepSchema(
                id="t3",
                title="3. Searching with Scrapingdog",
                detail="Skipped in DEMO MODE",
                status="pending",
            ),
            TimelineStepSchema(
                id="t4",
                title="4. Fetching official webpages",
                detail="Illustrative sample only · scholarships.gov.in",
                is_mono_detail=True,
                status="pending",
            ),
            TimelineStepSchema(
                id="t5",
                title="5. Checking relevance & dates",
                detail="Skipped in DEMO MODE",
                status="pending",
            ),
            TimelineStepSchema(
                id="t6",
                title="6. Preparing rescue plan",
                detail="Loaded 3 illustrative sample steps (Preview)",
                status="done",
            ),
        ],
        checklist=[
            ChecklistStepSchema(
                id="step-1",
                title="Update the AadhaarFaceRD application",
                description="Google Play Store se official UIDAI AadhaarFaceRD app update karein.",
                mobile_text="Update the AadhaarFaceRD application from Play Store.",
            ),
            ChecklistStepSchema(
                id="step-2",
                title="Check Aadhaar biometric lock/unlock status",
                description="myAadhaar portal par login karke biometric unlock karein aur 10 minute baad retry karein.",
                mobile_text="Check Aadhaar biometric lock/unlock status on myAadhaar.",
            ),
            ChecklistStepSchema(
                id="step-3",
                title="Follow the instructions on the official NSP grievance page",
                description="Agar error bana rahe, toh NSP Grievance portal par OTR reference ke saath ticket raise karein.",
                mobile_text="Follow instructions on the official NSP grievance page.",
            ),
        ],
        required_details=(
            "Illustrative sample details: NSP OTR Reference Number, registered mobile number (for myAadhaar OTP), and latest AadhaarFaceRD app."
        ),
        warning_text=warning_text,
        sources=sources,
    )


def _build_unconnected_demo_response(
    intent: SearchIntentPlan,
    detected_language: LanguageCode,
    response_language: LanguageCode,
) -> RescueResponse:
    """Demo fallback for non-sample queries when demo_mode=True is requested."""
    portal_summary = (
        f"{intent.portal_name} ({'MVP supported' if intent.is_mvp_supported else 'Planned integration'})"
        if intent.portal_name
        else "Unidentified portal"
    )

    clarification_note = ""
    if intent.needs_clarification and intent.clarification_questions:
        clarification_note = f" Additional context needed: {intent.clarification_questions[0]}"

    explanation = (
        f"Your question was analyzed locally in DEMO MODE ({portal_summary}). "
        "Live search and AI synthesis were not run because demo_mode was selected. "
        "No unverified steps or fabricated official citations were generated."
        f"{clarification_note}"
    )

    warning_text = (
        f"DEMO MODE — NOT LIVE: {' '.join(intent.privacy_warnings)}"
        if intent.privacy_warnings
        else f"DEMO MODE — NOT LIVE: {PRIVACY_NOTICE} Always verify steps directly on official .gov.in portals."
    )

    planned_query_display = (
        intent.planned_queries[0]
        if intent.planned_queries
        else "Pending query planner output"
    )

    return RescueResponse(
        demo_mode=True,
        demo_notice="DEMO MODE — NOT LIVE",
        is_sample_match=False,
        query=intent.original_question,
        detected_language=detected_language,
        response_language=response_language,
        verification_status="unconfirmed",
        verification_label="NOT CONFIRMED",
        title="Demo Mode — Live verification not run",
        explanation_heading="Demo Mode Notice",
        explanation=explanation,
        assistant_message=(
            "DEMO MODE — NOT LIVE: Prepared your privacy-safe search intent without calling live APIs."
            f"{clarification_note}"
        ),
        timeline_timestamp="DEMO MODE · Not live",
        timeline_steps=[
            TimelineStepSchema(
                id="c1",
                title="1. Understanding user query",
                detail=f"{portal_summary} · {detected_language}",
                status="done",
            ),
            TimelineStepSchema(
                id="c2",
                title="2. Planning search queries",
                detail=planned_query_display,
                is_mono_detail=True,
                status="done" if intent.allowed_domains else "pending",
            ),
            TimelineStepSchema(
                id="c3",
                title="3. Searching with Scrapingdog",
                detail="Skipped in DEMO MODE",
                status="pending",
            ),
            TimelineStepSchema(
                id="c4",
                title="4. Fetching official webpages",
                detail="Skipped in DEMO MODE",
                status="pending",
            ),
            TimelineStepSchema(
                id="c5",
                title="5. Checking relevance & dates",
                detail="Skipped in DEMO MODE",
                status="pending",
            ),
            TimelineStepSchema(
                id="c6",
                title="6. Preparing rescue plan",
                detail="Withheld in DEMO MODE",
                status="pending",
            ),
        ],
        checklist=[],
        required_details="Switch out of demo mode to run live official source verification.",
        warning_text=warning_text,
        sources=[],
    )


def _generate_demo_rescue_plan(request: RescueRequest) -> RescueResponse:
    detected = detect_language(request.question)
    response_language = request.language or detected
    intent = build_search_intent(QueryContextInput(question=request.question))

    if is_nsp_error_904_example(intent.original_question):
        return _build_nsp_demo_response(
            intent=intent,
            detected_language=detected,
            response_language=response_language,
        )

    return _build_unconnected_demo_response(
        intent=intent,
        detected_language=detected,
        response_language=response_language,
    )


def _build_live_timeline_steps(
    bundle: EvidenceBundle,
    detected_language: LanguageCode,
    final_detail: str,
    final_status: TimelineStepStatus,
) -> list[TimelineStepSchema]:
    portal_label = bundle.detected_portal or "General / Unidentified Portal"
    search_status: TimelineStepStatus = (
        "done"
        if bundle.has_search_snippet_evidence or bundle.has_full_webpage_evidence
        else "error"
    )
    extract_status: TimelineStepStatus = (
        "done"
        if bundle.has_full_webpage_evidence
        else ("error" if bundle.failed_extractions else "pending")
    )

    return [
        TimelineStepSchema(
            id="t1",
            title="1. Understanding user query",
            detail=f"{portal_label} · {detected_language}"
            + (f" · Error {bundle.detected_error_code}" if bundle.detected_error_code else ""),
            status="done",
        ),
        TimelineStepSchema(
            id="t2",
            title="2. Planning search queries",
            detail=bundle.search_query_used or bundle.user_question,
            is_mono_detail=True,
            status="done",
        ),
        TimelineStepSchema(
            id="t3",
            title="3. Searching with Scrapingdog",
            detail=(
                f"{len(bundle.search_snippets)} official result(s) validated"
                if search_status == "done"
                else bundle.status_message
            ),
            status=search_status,
        ),
        TimelineStepSchema(
            id="t4",
            title="4. Fetching official webpages",
            detail=(
                f"Extracted {len(bundle.webpage_evidence)} full webpage(s)"
                if bundle.has_full_webpage_evidence
                else f"0 full pages extracted ({len(bundle.failed_extractions)} failed)"
            ),
            status=extract_status,
        ),
        TimelineStepSchema(
            id="t5",
            title="5. Checking relevance & dates",
            detail=f"Evidence status: {bundle.retrieval_status}",
            status="done" if bundle.has_full_webpage_evidence else "active",
        ),
        TimelineStepSchema(
            id="t6",
            title="6. Preparing rescue plan",
            detail=final_detail,
            status=final_status,
        ),
    ]


def _build_all_bundle_sources(bundle: EvidenceBundle) -> list[OfficialSourceSchema]:
    """
    Build attributed OfficialSourceSchema items from an EvidenceBundle while keeping
    search snippets strictly separate from extracted webpage content.
    """
    snippet_by_url = {
        item.official_source_url: item for item in bundle.search_snippets
    }
    sources: list[OfficialSourceSchema] = []
    seen_urls: set[str] = set()

    for page in bundle.webpage_evidence:
        seen_urls.add(page.official_source_url)
        domain = page.normalized_domain or "official.gov.in"
        matching_snippet = snippet_by_url.get(page.official_source_url)
        date_part = (
            f"Date: {page.publication_date}"
            if page.publication_date
            else "Full webpage extracted"
        )
        sources.append(
            OfficialSourceSchema(
                title=page.page_title or (matching_snippet.page_title if matching_snippet else None) or domain,
                domain=domain,
                url=page.official_source_url,
                meta=f"{domain} · {date_part}",
                mobile_meta=f"{domain} · Full webpage",
                evidence_type="full_webpage",
                extraction_status=page.retrieval_status,
                snippet=matching_snippet.extracted_content if matching_snippet else None,
                extracted_content=page.extracted_content,
                publication_date=page.publication_date,
                headings=list(page.headings),
                instructions=list(page.instructions),
            )
        )

    for failed in bundle.failed_extractions:
        if failed.official_source_url in seen_urls:
            continue
        seen_urls.add(failed.official_source_url)
        domain = failed.normalized_domain or "official.gov.in"
        matching_snippet = snippet_by_url.get(failed.official_source_url)
        status_label = failed.retrieval_status.replace("_", " ")
        sources.append(
            OfficialSourceSchema(
                title=failed.page_title or (matching_snippet.page_title if matching_snippet else None) or domain,
                domain=domain,
                url=failed.official_source_url,
                meta=f"{domain} · Extraction {status_label} (snippet only)",
                mobile_meta=f"{domain} · {status_label}",
                evidence_type="failed_extraction",
                extraction_status=failed.retrieval_status,
                snippet=matching_snippet.extracted_content if matching_snippet else None,
                extracted_content=None,
                publication_date=failed.publication_date,
                failure_reason=failed.failure_reason,
            )
        )

    for snip in bundle.search_snippets:
        if snip.official_source_url in seen_urls:
            continue
        seen_urls.add(snip.official_source_url)
        domain = snip.normalized_domain or "official.gov.in"
        sources.append(
            OfficialSourceSchema(
                title=snip.page_title or domain,
                domain=domain,
                url=snip.official_source_url,
                meta=f"{domain} · Search snippet only (page not extracted)",
                mobile_meta=f"{domain} · Snippet only",
                evidence_type="search_snippet",
                extraction_status=snip.retrieval_status,
                snippet=snip.extracted_content,
                extracted_content=None,
            )
        )

    return sources


def _map_live_bundle_and_plan_to_response(
    bundle: EvidenceBundle,
    plan: GeminiRescuePlan,
    model_used: str,
    detected_language: LanguageCode,
    response_language: LanguageCode,
) -> RescueResponse:
    """Convert grounded GeminiRescuePlan + EvidenceBundle into API RescueResponse."""
    status = plan.evidence_confidence
    badge_labels = {
        "supported": "SUPPORTED",
        "partial": "PARTIALLY CONFIRMED",
        "unconfirmed": "NOT CONFIRMED",
    }
    titles = {
        "supported": "What we found",
        "partial": "Partial guidance found",
        "unconfirmed": "Sources could not confirm this issue",
    }

    # Build attributed OfficialSourceSchema list from validated cited URLs only.
    snippet_by_url = {
        item.official_source_url: item for item in bundle.search_snippets
    }
    evidence_lookup = {
        item.official_source_url: item for item in bundle.search_snippets
    }
    for item in bundle.webpage_evidence:
        evidence_lookup[item.official_source_url] = item

    sources: list[OfficialSourceSchema] = []
    for url in plan.cited_urls:
        item = evidence_lookup.get(url)
        if not item:
            continue
        domain = item.normalized_domain or "official.gov.in"
        matching_snippet = snippet_by_url.get(url)
        if item.evidence_type == "full_webpage":
            date_part = (
                f"Date: {item.publication_date}"
                if item.publication_date
                else "Full webpage extracted"
            )
            meta = f"{domain} · {date_part}"
            mobile_meta = f"{domain} · Full webpage"
        else:
            meta = f"{domain} · Search snippet only (full page not extracted)"
            mobile_meta = f"{domain} · Snippet only"

        sources.append(
            OfficialSourceSchema(
                title=item.page_title or domain,
                domain=domain,
                url=url,
                meta=meta,
                mobile_meta=mobile_meta,
                evidence_type="full_webpage" if item.evidence_type == "full_webpage" else "search_snippet",
                extraction_status=item.retrieval_status,
                snippet=matching_snippet.extracted_content if matching_snippet else None,
                extracted_content=item.extracted_content if item.evidence_type == "full_webpage" else None,
                publication_date=item.publication_date,
                headings=list(item.headings) if item.evidence_type == "full_webpage" else [],
                instructions=list(item.instructions) if item.evidence_type == "full_webpage" else [],
            )
        )

    checklist_items: list[ChecklistStepSchema] = [
        ChecklistStepSchema(
            id=f"step-{idx}",
            title=step.title,
            description=step.description,
            mobile_text=step.mobile_text or step.title,
        )
        for idx, step in enumerate(plan.solution_steps, start=1)
    ]

    required_details = (
        ", ".join(plan.required_documents)
        if plan.required_documents
        else "No specific document requirements were confirmed in the retrieved official pages."
    )

    warning_parts: list[str] = []
    if bundle.privacy_warnings:
        warning_parts.extend(bundle.privacy_warnings)
    for w in plan.warnings:
        if w not in warning_parts:
            warning_parts.append(w)
    warning_text = " ".join(warning_parts) if warning_parts else PRIVACY_NOTICE

    explanation_parts = [plan.problem_understanding]
    if plan.likely_cause:
        explanation_parts.append(f"Likely cause: {plan.likely_cause}")
    if plan.limitations:
        explanation_parts.append(f"Limitations: {' '.join(plan.limitations)}")
    explanation = " ".join(part.strip() for part in explanation_parts if part.strip())

    checked_utc = (
        datetime.now(timezone.utc).replace(microsecond=0).strftime("%d %b %Y, %H:%M UTC")
    )

    timeline_steps = _build_live_timeline_steps(
        bundle=bundle,
        detected_language=detected_language,
        final_detail=f"Synthesized via {model_used} · {badge_labels[status]}",
        final_status="done" if status != "unconfirmed" else "active",
    )

    return RescueResponse(
        mode="live_ai",
        demo_mode=False,
        demo_notice="LIVE VERIFICATION",
        gemini_enabled=True,
        evidence_only=False,
        is_sample_match=False,
        query=bundle.user_question,
        detected_portal=bundle.detected_portal,
        detected_error_code=bundle.detected_error_code,
        detected_language=detected_language,
        response_language=response_language,
        verification_status=status,
        verification_label=badge_labels[status],
        title=titles[status],
        explanation_heading=plan.explanation_heading,
        explanation=explanation,
        likely_cause=plan.likely_cause,
        assistant_message=plan.assistant_summary,
        timeline_timestamp=f"Checked: {checked_utc}",
        timeline_steps=timeline_steps,
        checklist=checklist_items,
        required_details=required_details,
        warning_text=warning_text,
        limitations=plan.limitations,
        model_used=model_used,
        evidence_status=bundle.retrieval_status,
        evidence_bundle=bundle,
        sources=sources,
    )


def _map_evidence_only_bundle_to_response(
    bundle: EvidenceBundle,
    detected_language: LanguageCode,
    response_language: LanguageCode,
) -> RescueResponse:
    """
    Build a transparent Evidence-Only RescueResponse directly from EvidenceBundle
    when Gemini is disabled or GEMINI_API_KEY is unset. Never fabricates AI steps.
    """
    ai_disabled_notices: dict[LanguageCode, str] = {
        "en": (
            "AI-generated guidance is currently disabled. Showing verified Scrapingdog search "
            "results and extracted official webpage content only—no AI-synthesized rescue plan was generated."
        ),
        "hi": (
            "AI द्वारा तैयार मार्गदर्शन अभी बंद है। केवल Scrapingdog खोज परिणाम और आधिकारिक "
            "वेबपेज से प्राप्त सामग्री दिखाई जा रही है—कोई AI कदम नहीं बनाए गए हैं।"
        ),
        "hinglish": (
            "AI-generated guidance abhi disabled hai. Sirf live Scrapingdog search results aur "
            "official webpages se nikala gaya content dikhaya ja raha hai—koi AI rescue steps nahi banaye gaye."
        ),
    }
    ai_status_notice = ai_disabled_notices[response_language]

    if bundle.retrieval_status == "sufficient_evidence":
        status = "supported"
        badge_label = "OFFICIAL EVIDENCE"
        title = "Official portal evidence retrieved (AI disabled)"
    elif bundle.retrieval_status == "snippet_only_evidence":
        status = "partial"
        badge_label = "SNIPPETS ONLY"
        title = "Official search snippets found (full page unavailable)"
    else:
        status = "unconfirmed"
        badge_label = "INSUFFICIENT EVIDENCE"
        title = "No usable official evidence found"

    heading_map: dict[LanguageCode, str] = {
        "en": "Retrieved Official Evidence (AI Disabled)",
        "hi": "आधिकारिक स्रोतों से प्राप्त साक्ष्य (AI बंद)",
        "hinglish": "Official Sources Evidence Summary (AI Disabled)",
    }

    context_parts: list[str] = []
    if bundle.detected_portal:
        context_parts.append(f"Detected portal: {bundle.detected_portal}.")
    if bundle.detected_error_code:
        context_parts.append(f"Detected error code: {bundle.detected_error_code}.")
    context_prefix = " ".join(context_parts)

    explanation = " ".join(
        part
        for part in [
            context_prefix,
            bundle.status_message,
            ai_status_notice,
        ]
        if part
    )

    if bundle.retrieval_status == "sufficient_evidence":
        assistant_by_lang: dict[LanguageCode, str] = {
            "en": (
                f"Retrieved {len(bundle.webpage_evidence)} full official webpage(s) and "
                f"{len(bundle.search_snippets)} search snippet(s). AI guidance is disabled, "
                "so review the extracted official content and source links directly."
            ),
            "hi": (
                f"{len(bundle.webpage_evidence)} आधिकारिक वेबपेज और {len(bundle.search_snippets)} खोज स्निपेट मिले हैं। "
                "AI मार्गदर्शन बंद है, कृपया नीचे दी गई आधिकारिक सामग्री और लिंक देखें।"
            ),
            "hinglish": (
                f"{len(bundle.webpage_evidence)} official webpage(s) aur {len(bundle.search_snippets)} search snippet(s) mile hain. "
                "AI guidance abhi disabled hai, isliye niche diya gaya verified official content aur links dekhein."
            ),
        }
    elif bundle.retrieval_status == "snippet_only_evidence":
        assistant_by_lang = {
            "en": (
                f"Found {len(bundle.search_snippets)} official search snippet(s), but full webpage extraction "
                f"did not succeed ({len(bundle.failed_extractions)} failed/blocked). AI guidance is disabled."
            ),
            "hi": (
                f"{len(bundle.search_snippets)} आधिकारिक खोज स्निपेट मिले, लेकिन पूरा वेबपेज निकाला नहीं जा सका "
                f"({len(bundle.failed_extractions)} विफल/ब्लॉक)। AI मार्गदर्शन बंद है।"
            ),
            "hinglish": (
                f"{len(bundle.search_snippets)} official search snippet(s) mile hain, lekin full webpage extract nahi ho paya "
                f"({len(bundle.failed_extractions)} failed/blocked). AI guidance disabled hai."
            ),
        }
    else:
        assistant_by_lang = {
            "en": f"{bundle.status_message} AI guidance is disabled.",
            "hi": f"{bundle.status_message} AI मार्गदर्शन बंद है।",
            "hinglish": f"{bundle.status_message} AI guidance disabled hai.",
        }

    limitations: list[str] = [ai_status_notice, bundle.status_message]
    if bundle.rejected_unapproved_urls_count > 0:
        limitations.append(
            f"Filtered out {bundle.rejected_unapproved_urls_count} unapproved or non-official URL(s)."
        )
    if bundle.retrieval_status == "snippet_only_evidence":
        limitations.append(
            "Only Google Search snippets were available; full webpage instructions could not be extracted."
        )
    if bundle.failed_extractions:
        limitations.append(
            f"{len(bundle.failed_extractions)} official page extraction(s) were blocked, empty, or timed out."
        )
    if bundle.clarification_questions:
        limitations.extend(bundle.clarification_questions)

    warning_parts: list[str] = []
    if bundle.privacy_warnings:
        warning_parts.extend(bundle.privacy_warnings)
    if bundle.retrieval_status in ("no_search_results", "insufficient_evidence", "extraction_failed"):
        warning_parts.append(
            "Official evidence is insufficient or unavailable for this query. Please check the official .gov.in portal directly."
        )
    elif bundle.retrieval_status == "snippet_only_evidence":
        warning_parts.append(
            "Full official pages could not be extracted; treat search snippets cautiously and open the official URLs directly."
        )
    warning_parts.append(PRIVACY_NOTICE)
    warning_parts.append(bundle.untrusted_data_notice)
    warning_text = " ".join(warning_parts)

    required_details = (
        "Suggested clarifications: " + " ".join(bundle.clarification_questions)
        if bundle.clarification_questions
        else "AI-generated checklist steps and document guesses are omitted while Gemini is disabled. Check the extracted official text below."
    )

    checked_utc = (
        datetime.now(timezone.utc).replace(microsecond=0).strftime("%d %b %Y, %H:%M UTC")
    )

    timeline_steps = _build_live_timeline_steps(
        bundle=bundle,
        detected_language=detected_language,
        final_detail="AI guidance disabled · Returning live official evidence only",
        final_status="pending",
    )

    return RescueResponse(
        mode="live_evidence_only",
        demo_mode=False,
        demo_notice="LIVE EVIDENCE-ONLY MODE — AI DISABLED",
        gemini_enabled=False,
        evidence_only=True,
        ai_status_notice=ai_status_notice,
        is_sample_match=False,
        query=bundle.user_question,
        detected_portal=bundle.detected_portal,
        detected_error_code=bundle.detected_error_code,
        detected_language=detected_language,
        response_language=response_language,
        verification_status=status,
        verification_label=badge_label,
        title=title,
        explanation_heading=heading_map[response_language],
        explanation=explanation,
        likely_cause=None,
        assistant_message=assistant_by_lang[response_language],
        timeline_timestamp=f"Checked: {checked_utc}",
        timeline_steps=timeline_steps,
        checklist=[],
        required_details=required_details,
        warning_text=warning_text,
        limitations=limitations,
        model_used=None,
        evidence_status=bundle.retrieval_status,
        evidence_bundle=bundle,
        sources=_build_all_bundle_sources(bundle),
    )


async def generate_live_rescue_plan(
    request: RescueRequest,
    *,
    search_transport: Optional[httpx.AsyncBaseTransport] = None,
    scrape_transport: Optional[httpx.AsyncBaseTransport] = None,
    gemini_generate_fn: Optional[Callable[[str, str, str], Any]] = None,
) -> RescueResponse:
    """
    Execute the complete live rescue workflow:
    User Question -> Scrapingdog Search -> Official Domain Validation ->
    Webpage Extraction -> Evidence Pipeline ->
    Gemini synthesis (when enabled) OR Evidence-Only Response (when disabled).
    """
    if request.demo_mode:
        return _generate_demo_rescue_plan(request)

    detected = detect_language(request.question)
    response_language = request.language or detected

    bundle = await build_evidence_bundle(
        request.question,
        search_transport=search_transport,
        scrape_transport=scrape_transport,
    )

    if bundle.retrieval_status == "search_failed":
        raise ScrapingdogServiceError(
            bundle.status_message or "Live search service failed.",
            status_code=bundle.search_error_status_code or 502,
        )

    if not is_gemini_enabled():
        return _map_evidence_only_bundle_to_response(
            bundle=bundle,
            detected_language=detected,
            response_language=response_language,
        )

    plan, model_used = await synthesize_rescue_plan(
        bundle,
        response_language=response_language,
        generate_fn=gemini_generate_fn,
    )

    return _map_live_bundle_and_plan_to_response(
        bundle=bundle,
        plan=plan,
        model_used=model_used,
        detected_language=detected,
        response_language=response_language,
    )


def generate_rescue_plan(request: RescueRequest) -> RescueResponse:
    """Synchronous entry point preserved explicitly for explicit DEMO MODE callers."""
    return _generate_demo_rescue_plan(request)
