from datetime import datetime, timezone
import os
import re
from typing import Any, Callable, Literal, Optional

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
    EvidenceStatusLabel,
    EvidenceStatusSchema,
    EvidenceSummarySchema,
    GroundedRequirementSchema,
    LanguageCode,
    OfficialSourceSchema,
    ProblemIdentifiedSchema,
    RecommendedStepSchema,
    RequiredDocumentsConditionsSchema,
    RescueRequest,
    RescueResponse,
    StructuredRescueSchema,
    TimelineStepSchema,
    TimelineStepStatus,
    WarningsPrecautionsSchema,
)
from services.evidence_analyzer import (
    extract_grounded_requirements,
    extract_grounded_steps,
)
from services.evidence_pipeline import build_evidence_bundle
from services.gemini_service import (
    GeminiServiceError,
    is_gemini_configured,
    is_gemini_enabled,
    synthesize_rescue_plan,
)
from services.openrouter_service import (
    OpenRouterServiceError,
    is_openrouter_configured,
    is_openrouter_enabled,
    synthesize_rescue_plan as synthesize_openrouter_rescue_plan,
)
from services.scrapingdog_service import (
    ScrapingdogServiceError,
    _get_api_key as _get_scrapingdog_key,
)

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


def resolve_active_ai_provider() -> Optional[Literal["openrouter", "gemini"]]:
    """
    Determine which AI synthesis backend to use:
    - AI_PROVIDER=none -> Evidence-Only Mode
    - AI_PROVIDER=openrouter -> OpenRouter (alternative to Gemini)
    - AI_PROVIDER=gemini -> Gemini
    - AI_PROVIDER=auto (default) -> OpenRouter if enabled, else Gemini if enabled, else None
    """
    raw_choice = (os.getenv("AI_PROVIDER") or "auto").strip().lower()
    if raw_choice in ("none", "off", "disabled", "evidence_only"):
        return None
    if raw_choice == "openrouter":
        return "openrouter"
    if raw_choice == "gemini":
        return "gemini"
    if is_openrouter_enabled():
        return "openrouter"
    if is_gemini_enabled():
        return "gemini"
    return None


def are_live_integrations_configured() -> bool:
    """Return True when Scrapingdog and at least one AI provider (OpenRouter or Gemini) are configured."""
    try:
        _get_scrapingdog_key()
    except Exception:
        return False
    return is_openrouter_configured() or is_gemini_configured()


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

    demo_steps = [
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
    ]

    demo_structured = StructuredRescueSchema(
        problem_identified=ProblemIdentifiedSchema(
            portal_name=intent.portal_name or "National Scholarship Portal (NSP)",
            portal_id=intent.portal_id or "nsp",
            portal_support_tier=intent.portal_support_tier,
            service_name=intent.service or "Face Authentication",
            troubleshooting_category=intent.problem_category or "Face Authentication / Biometric Error",
            reported_issue=intent.original_question,
            error_code=intent.error_code or "904",
            short_explanation=explanation,
            missing_information=list(intent.missing_context),
            evidence_addresses_problem=False,
        ),
        evidence_summary=EvidenceSummarySchema(
            what_sources_confirm="DEMO MODE — Illustrative sample preview only (live Scrapingdog search was not executed).",
            evidence_source_kind="demo_sample",
            source_references=["scholarships.gov.in (Demo sample)"],
        ),
        recommended_steps=[
            RecommendedStepSchema(
                step_number=idx,
                title=step.title,
                instruction=step.description,
                mobile_text=step.mobile_text,
                supporting_source_title="NSP OTR & Face Authentication FAQ (Illustrative Sample)",
                supporting_source_url=sample_url,
                evidence_type="demo_sample",
            )
            for idx, step in enumerate(demo_steps, start=1)
        ],
        required_documents_or_conditions=RequiredDocumentsConditionsSchema(
            has_confirmed_requirements=False,
            items=[],
            status_note="DEMO MODE — Switch out of demo mode to check live official source requirements.",
        ),
        warnings_and_precautions=WarningsPrecautionsSchema(
            items=[
                "DEMO MODE — NOT LIVE: Do not rely on sample preview text as current official confirmation.",
                PRIVACY_NOTICE,
            ],
            sensitive_data_never_requested_note="Never share your Aadhaar number, OTP, password, or banking credentials.",
        ),
        evidence_status=EvidenceStatusSchema(
            code="demo_preview",
            label="Insufficient evidence",
            detail="Offline demo preview shown; live official verification has not been executed.",
            clarification_needed=False,
            clarification_questions=[],
        ),
    )

    return RescueResponse(
        demo_mode=True,
        demo_notice="DEMO MODE — NOT LIVE",
        is_sample_match=True,
        query=intent.original_question,
        detected_portal=intent.portal_name,
        detected_error_code=intent.error_code,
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
        checklist=demo_steps,
        required_details=(
            "Illustrative sample details: NSP OTR Reference Number, registered mobile number (for myAadhaar OTP), and latest AadhaarFaceRD app."
        ),
        warning_text=warning_text,
        sources=sources,
        structured_rescue=demo_structured,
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
        structured_rescue=StructuredRescueSchema(
            problem_identified=ProblemIdentifiedSchema(
                portal_name=intent.portal_name,
                portal_id=intent.portal_id,
                portal_support_tier=intent.portal_support_tier,
                service_name=intent.service,
                troubleshooting_category=intent.problem_category,
                reported_issue=intent.original_question,
                error_code=intent.error_code,
                short_explanation=explanation,
                missing_information=list(intent.missing_context),
                evidence_addresses_problem=False,
            ),
            evidence_summary=EvidenceSummarySchema(
                what_sources_confirm="DEMO MODE — Live official search was not performed.",
                evidence_source_kind="none",
            ),
            recommended_steps=[],
            required_documents_or_conditions=RequiredDocumentsConditionsSchema(
                has_confirmed_requirements=False,
                items=[],
                status_note="No requirements confirmed because live search was not executed in DEMO MODE.",
            ),
            warnings_and_precautions=WarningsPrecautionsSchema(
                items=[PRIVACY_NOTICE, "Always verify instructions directly on official .gov.in portals."],
                sensitive_data_never_requested_note="Never share Aadhaar numbers, OTPs, passwords, or banking credentials.",
            ),
            evidence_status=EvidenceStatusSchema(
                code="demo_not_run",
                label="Insufficient evidence",
                detail="Demo mode skips live Scrapingdog search and extraction.",
                clarification_needed=intent.needs_clarification,
                clarification_questions=list(intent.clarification_questions),
            ),
        ),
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

    ai_overview_suffix = (
        " + Google AI Overview"
        if bundle.ai_overview and bundle.ai_overview.available and bundle.ai_overview.summary_text
        else ""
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
                f"{len(bundle.search_snippets)} official result(s) validated{ai_overview_suffix}"
                if search_status == "done"
                else f"{bundle.status_message}{ai_overview_suffix}"
            ),
            status="done" if (search_status == "done" or bool(ai_overview_suffix)) else "error",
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
    provider: Literal["openrouter", "gemini"] = "gemini",
) -> RescueResponse:
    """Convert grounded AI RescuePlan (OpenRouter or Gemini) + EvidenceBundle into API RescueResponse."""
    provider_label = "OpenRouter" if provider == "openrouter" else "Gemini"
    status = plan.evidence_confidence
    badge_labels = {
        "supported": "SUPPORTED",
        "partial": "PARTIALLY CONFIRMED",
        "unconfirmed": "NOT CONFIRMED",
    }
    titles = {
        "supported": "What you can do",
        "partial": "Partial answer found",
        "unconfirmed": "Official answer not confirmed yet",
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
        for idx, step in enumerate(plan.solution_steps[:4], start=1)
    ]

    required_details = (
        ", ".join(plan.required_documents)
        if plan.required_documents
        else "No extra document requirements were confirmed on these official pages."
    )

    warning_parts: list[str] = []
    if bundle.privacy_warnings:
        warning_parts.extend(bundle.privacy_warnings)
    for w in plan.warnings:
        if w not in warning_parts:
            warning_parts.append(w)
    warning_text = " ".join(warning_parts) if warning_parts else PRIVACY_NOTICE

    explanation_parts = [plan.problem_understanding]
    if plan.likely_cause and plan.likely_cause.lower() not in plan.problem_understanding.lower():
        explanation_parts.append(plan.likely_cause)
    explanation = " ".join(part.strip() for part in explanation_parts if part.strip())

    checked_utc = (
        datetime.now(timezone.utc).replace(microsecond=0).strftime("%d %b %Y, %H:%M UTC")
    )

    timeline_steps = _build_live_timeline_steps(
        bundle=bundle,
        detected_language=detected_language,
        final_detail=f"Synthesized via {provider_label} ({model_used}) · {badge_labels[status]}",
        final_status="done" if status != "unconfirmed" else "active",
    )

    base_structured = _build_structured_evidence_only_rescue(
        bundle,
        short_explanation=explanation or plan.problem_understanding,
    )
    primary_source_title = (
        sources[0].title if sources else (bundle.detected_portal or "Official Portal")
    )
    primary_source_url = sources[0].url if sources else "https://india.gov.in/"
    primary_source_kind: Literal["full_webpage", "search_snippet", "demo_sample"] = (
        "full_webpage" if bundle.has_full_webpage_evidence else "search_snippet"
    )
    structured_steps = [
        RecommendedStepSchema(
            step_number=idx,
            title=step.title,
            instruction=step.description,
            mobile_text=step.mobile_text or step.title,
            supporting_source_title=primary_source_title,
            supporting_source_url=primary_source_url,
            evidence_type=primary_source_kind,
        )
        for idx, step in enumerate(plan.solution_steps[:4], start=1)
    ] or base_structured.recommended_steps[:4]

    structured_reqs = (
        RequiredDocumentsConditionsSchema(
            has_confirmed_requirements=True,
            items=[
                GroundedRequirementSchema(
                    requirement=doc,
                    requirement_type="document",
                    supporting_source_title=primary_source_title,
                    supporting_source_url=primary_source_url,
                    evidence_type=primary_source_kind,
                )
                for doc in plan.required_documents
            ],
            status_note=f"Confirmed {len(plan.required_documents)} requirement/condition note(s) via {provider_label} synthesis grounded in retrieved official sources.",
        )
        if plan.required_documents
        else base_structured.required_documents_or_conditions
    )

    structured = StructuredRescueSchema(
        problem_identified=base_structured.problem_identified.model_copy(
            update={"short_explanation": plan.problem_understanding}
        ),
        evidence_summary=base_structured.evidence_summary,
        recommended_steps=structured_steps,
        required_documents_or_conditions=structured_reqs,
        warnings_and_precautions=WarningsPrecautionsSchema(
            items=[w for w in plan.warnings if w] or base_structured.warnings_and_precautions.items,
            sensitive_data_never_requested_note=base_structured.warnings_and_precautions.sensitive_data_never_requested_note,
        ),
        evidence_status=base_structured.evidence_status,
    )

    return RescueResponse(
        mode="live_ai",
        demo_mode=False,
        demo_notice=f"LIVE VERIFICATION · {provider_label.upper()}",
        gemini_enabled=(provider == "gemini"),
        openrouter_enabled=(provider == "openrouter"),
        ai_provider=provider,
        evidence_only=False,
        ai_status_notice=(
            f"Synthesized from retrieved official Scrapingdog evidence & Google AI Overview using {provider_label} ({model_used})."
        ),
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
        structured_rescue=structured,
    )


def _make_step_title(instruction_text: str) -> str:
    """Create a short, readable step heading from a grounded official sentence."""
    words = instruction_text.split()
    snippet = " ".join(words[:7]).rstrip(".,;:")
    return f"{snippet}..." if len(words) > 7 else snippet


def _build_structured_evidence_only_rescue(
    bundle: EvidenceBundle,
    *,
    short_explanation: str,
) -> StructuredRescueSchema:
    """Build Sections A–F strictly from retrieved official evidence without AI synthesis."""
    # Section F: Evidence Status mapping
    status_label: EvidenceStatusLabel
    if bundle.retrieval_status in ("search_failed", "extraction_failed") and not bundle.has_search_snippet_evidence:
        status_label = "Source unavailable"
    elif bundle.has_conflicting_evidence or bundle.retrieval_status == "conflicting_evidence":
        status_label = "Conflicting official information"
    elif (
        bundle.homepage_only_evidence
        or not bundle.evidence_addresses_problem
        or bundle.retrieval_status in ("no_search_results", "insufficient_evidence")
    ):
        status_label = "Insufficient evidence"
    elif bundle.retrieval_status == "snippet_only_evidence":
        status_label = "Official search snippet only"
    else:
        status_label = "Official information extracted"

    # Section B: Evidence Summary
    if bundle.has_full_webpage_evidence and bundle.has_search_snippet_evidence:
        source_kind = "mixed"
    elif bundle.has_full_webpage_evidence:
        source_kind = "extracted_webpage"
    elif bundle.has_search_snippet_evidence:
        source_kind = "search_snippet"
    else:
        source_kind = "none"

    source_refs: list[str] = []
    seen_ref_urls: set[str] = set()
    for item in [*bundle.webpage_evidence, *bundle.search_snippets]:
        if item.official_source_url in seen_ref_urls:
            continue
        seen_ref_urls.add(item.official_source_url)
        label = item.page_title or item.normalized_domain or item.official_source_url
        kind_tag = "Extracted webpage" if item.evidence_type == "full_webpage" else "Search snippet"
        source_refs.append(f"{label} ({kind_tag})")

    if bundle.has_conflicting_evidence:
        what_confirms = (
            " ".join(bundle.conflict_notes)
            if bundle.conflict_notes
            else "Retrieved official sources contain conflicting claims that must be verified directly."
        )
    elif bundle.homepage_only_evidence:
        what_confirms = (
            "Only a general official portal homepage was extracted. A portal homepage alone does not confirm the cause or resolution for your specific problem."
        )
    elif bundle.webpage_evidence:
        primary = bundle.webpage_evidence[0]
        lead = primary.instructions[0] if primary.instructions else primary.extracted_content[:260].strip()
        what_confirms = (
            f"Extracted official webpage '{primary.page_title or primary.normalized_domain}' states: {lead}"
        )
    elif bundle.search_snippets:
        primary_snip = bundle.search_snippets[0]
        what_confirms = (
            f"Full webpage extraction did not succeed. Official search snippet from "
            f"'{primary_snip.page_title or primary_snip.normalized_domain}' notes: {primary_snip.extracted_content}"
        )
    else:
        what_confirms = bundle.status_message

    # Section C: Grounded Recommended Next Steps
    recommended_steps: list[RecommendedStepSchema] = []
    allow_steps = (
        not bundle.has_conflicting_evidence
        and not bundle.homepage_only_evidence
        and bundle.evidence_addresses_problem
        and bundle.retrieval_status in ("sufficient_evidence", "snippet_only_evidence")
    )
    if allow_steps:
        grounded_pairs = extract_grounded_steps(
            bundle.webpage_evidence, bundle.search_snippets
        )[:4]
        for idx, (step_text, source_item) in enumerate(grounded_pairs, start=1):
            source_title = (
                source_item.page_title
                or source_item.normalized_domain
                or source_item.official_source_url
            )
            mobile_summary = (
                step_text
                if len(step_text) <= 95
                else f"{step_text[:92].rstrip()}..."
            )
            recommended_steps.append(
                RecommendedStepSchema(
                    step_number=idx,
                    title=_make_step_title(step_text),
                    instruction=step_text,
                    mobile_text=mobile_summary,
                    supporting_source_title=source_title,
                    supporting_source_url=source_item.official_source_url,
                    evidence_type=source_item.evidence_type,
                )
            )

    # Section D: Required Documents or Conditions (only from extracted full pages when not conflicting)
    req_items: list[GroundedRequirementSchema] = []
    if (
        bundle.webpage_evidence
        and not bundle.has_conflicting_evidence
        and bundle.evidence_addresses_problem
        and not bundle.homepage_only_evidence
    ):
        for req_text, req_type, src_page in extract_grounded_requirements(
            bundle.webpage_evidence
        ):
            req_items.append(
                GroundedRequirementSchema(
                    requirement=req_text,
                    requirement_type="document" if req_type == "document" else "condition",
                    supporting_source_title=(
                        src_page.page_title or src_page.normalized_domain or src_page.official_source_url
                    ),
                    supporting_source_url=src_page.official_source_url,
                    evidence_type="full_webpage",
                )
            )

    req_status_note = (
        f"Confirmed {len(req_items)} requirement/condition note(s) from retrieved official webpage(s)."
        if req_items
        else "No specific required documents, fees, deadlines, or eligibility conditions were confirmed in the retrieved official sources."
    )

    # Section E: Warnings and Precautions
    warning_items: list[str] = []
    for item in [
        *bundle.privacy_warnings,
        "Never share your Aadhaar number, OTP, password, PIN, or banking credentials.",
    ]:
        if item and item not in warning_items:
            warning_items.append(item)

    if bundle.has_conflicting_evidence:
        warning_items.append(
            "Do not act blindly while official sources disagree; open the official .gov.in notice directly and check publication dates."
        )
    if bundle.homepage_only_evidence:
        warning_items.append(
            "An official portal homepage does not prove that a specific error or scheme issue is resolved."
        )
    if bundle.failed_extractions or bundle.retrieval_status in (
        "snippet_only_evidence",
        "extraction_failed",
        "search_failed",
    ):
        warning_items.append(
            "Avoid repeated rapid retries if a login, OTP, or authentication page is failing or blocked; check official announcements first."
        )
    warning_items.append(
        "Verify every action directly on the linked official .gov.in portal before submitting applications or fees."
    )

    # Clarifications when evidence is insufficient or query is ambiguous
    clarification_questions = list(bundle.clarification_questions)
    if status_label in ("Insufficient evidence", "Conflicting official information", "Source unavailable") and not clarification_questions:
        if bundle.detected_portal:
            clarification_questions.append(
                f"Please share the exact on-screen error message, code, or scheme/service page on {bundle.detected_portal} (without including Aadhaar numbers or passwords)."
            )
        else:
            clarification_questions.append(
                "Please name the government portal/scheme and exact error message so official .gov.in pages can be searched accurately."
            )

    clarification_needed = bool(clarification_questions) and (
        status_label in ("Insufficient evidence", "Conflicting official information", "Source unavailable")
        or bool(bundle.missing_context)
    )

    return StructuredRescueSchema(
        problem_identified=ProblemIdentifiedSchema(
            portal_name=bundle.detected_portal,
            portal_id=bundle.detected_portal_id,
            portal_support_tier=bundle.portal_support_tier,
            service_name=bundle.detected_service,
            troubleshooting_category=bundle.detected_problem_category,
            reported_issue=bundle.user_question,
            error_code=bundle.detected_error_code,
            short_explanation=short_explanation,
            missing_information=list(bundle.missing_context),
            evidence_addresses_problem=bundle.evidence_addresses_problem,
        ),
        evidence_summary=EvidenceSummarySchema(
            what_sources_confirm=what_confirms,
            ai_overview_summary=(
                bundle.ai_overview.summary_text
                if bundle.ai_overview and bundle.ai_overview.available and bundle.ai_overview.summary_text
                else None
            ),
            evidence_source_kind=source_kind,
            extracted_page_count=len(bundle.webpage_evidence),
            snippet_count=len(bundle.search_snippets),
            failed_count=len(bundle.failed_extractions),
            duplicate_sources_removed=bundle.duplicate_sources_removed,
            rejected_unapproved_urls_count=bundle.rejected_unapproved_urls_count,
            homepage_only_warning=(
                bundle.status_message if bundle.homepage_only_evidence else None
            ),
            conflicting_information_detected=bundle.has_conflicting_evidence,
            conflict_notes=list(bundle.conflict_notes),
            source_references=source_refs,
        ),
        recommended_steps=recommended_steps,
        required_documents_or_conditions=RequiredDocumentsConditionsSchema(
            has_confirmed_requirements=len(req_items) > 0,
            items=req_items,
            status_note=req_status_note,
        ),
        warnings_and_precautions=WarningsPrecautionsSchema(
            items=warning_items,
            sensitive_data_never_requested_note="PortalRescue AI will never ask for Aadhaar numbers, OTPs, passwords, or banking credentials.",
        ),
        evidence_status=EvidenceStatusSchema(
            code=bundle.retrieval_status,
            label=status_label,
            detail=bundle.status_message,
            clarification_needed=clarification_needed,
            clarification_questions=clarification_questions,
        ),
    )


def _build_simple_citizen_copy(
    bundle: EvidenceBundle,
    response_language: LanguageCode,
) -> tuple[str, str]:
    """
    Build simple, jargon-free (problem_explanation, outcome_message) copy in the user's
    language without mentioning internal search/extraction mechanics.
    """
    portal = bundle.detected_portal or (
        "संबंधित सरकारी पोर्टल"
        if response_language == "hi"
        else ("govt portal" if response_language == "hinglish" else "the official government portal")
    )
    service = bundle.detected_service or (
        "ऑनलाइन सेवा"
        if response_language == "hi"
        else ("online service" if response_language == "hinglish" else "online service")
    )
    err = bundle.detected_error_code

    if response_language == "hi":
        if err:
            problem = f"{portal} पर {service} के दौरान त्रुटि कोड {err} की समस्या आ रही है।"
        else:
            problem = f"आप {portal} की {service} से जुड़ी समस्या की जांच करना चाहते हैं।"

        if bundle.retrieval_status == "sufficient_evidence":
            outcome = f"{portal} के आधिकारिक पेज से सही जानकारी मिल गई है। नीचे दिए गए आसान कदम अपनाएं।"
        elif bundle.retrieval_status == "conflicting_evidence":
            outcome = f"{portal} की अलग-अलग आधिकारिक सूचनाओं में अंतर मिला है। कोई कदम उठाने से पहले आधिकारिक वेबसाइट खुद देखें।"
        elif bundle.retrieval_status == "snippet_only_evidence":
            outcome = f"आधिकारिक वेबसाइट का पूरा पेज अभी नहीं खुल पाया, केवल संक्षिप्त झलक मिली है। पक्की पुष्टि के लिए नीचे दिया आधिकारिक लिंक खोलें।"
        else:
            outcome = f"{portal} से इस समस्या का पक्का समाधान अभी नहीं मिल पाया है। बिना पुष्टि के किसी गलत कदम से बचें।"
        return problem, outcome

    if response_language == "hinglish":
        if err:
            problem = f"{portal} par {service} karte waqt Error {err} aa raha hai."
        else:
            problem = f"Aapko {portal} ki {service} mein madad chahiye."

        if bundle.retrieval_status == "sufficient_evidence":
            outcome = f"{portal} ke official page se sahi jaankari mil gayi hai. Niche diye gaye asaan steps follow karein."
        elif bundle.retrieval_status == "conflicting_evidence":
            outcome = f"{portal} ki do official jaankariyon mein farq mila hai. Action lene se pehle official website par khud verify karein."
        elif bundle.retrieval_status == "snippet_only_evidence":
            outcome = f"Official website ka poora page load nahi ho paya, sirf ek chhota preview mila hai. Poori jaankari ke liye niche diya official link kholein."
        else:
            outcome = f"{portal} se is samasya ka pakka hal abhi nahi mil paya hai. Bina verify kiye koi step follow na karein."
        return problem, outcome

    # Simple English
    if err:
        problem = f"You are facing Error {err} while using {service} on {portal}."
    else:
        problem = f"You need help checking or fixing {service} on {portal}."

    if bundle.retrieval_status == "sufficient_evidence":
        outcome = f"We found official guidance on {portal}. Follow the steps below to resolve this."
    elif bundle.retrieval_status == "conflicting_evidence":
        outcome = f"Different official notices on {portal} give conflicting details. Open the official notice directly before taking action."
    elif bundle.retrieval_status == "snippet_only_evidence":
        outcome = f"Only a short preview from {portal} could be read right now. Open the official website link below to confirm full instructions."
    else:
        outcome = f"Official pages on {portal} did not confirm a specific solution for this issue yet."
    return problem, outcome


def _map_evidence_only_bundle_to_response(
    bundle: EvidenceBundle,
    detected_language: LanguageCode,
    response_language: LanguageCode,
) -> RescueResponse:
    """
    Build a transparent Evidence-Only RescueResponse directly from EvidenceBundle
    when AI synthesis is disabled. Keeps main answer simple and jargon-free.
    """
    ai_disabled_notices: dict[LanguageCode, str] = {
        "en": (
            "AI summary is currently disabled; showing direct official portal guidance."
        ),
        "hi": (
            "AI सारांश अभी बंद है; केवल आधिकारिक पोर्टल की सीधी जानकारी दिखाई जा रही है।"
        ),
        "hinglish": (
            "AI summary abhi disabled hai; sirf official portal ki seedhi jaankari dikhayi ja rahi hai."
        ),
    }
    ai_status_notice = ai_disabled_notices[response_language]

    if bundle.retrieval_status == "sufficient_evidence":
        status = "supported"
        badge_label = "OFFICIAL EVIDENCE"
        title = "What you can do"
    elif bundle.retrieval_status == "conflicting_evidence":
        status = "partial"
        badge_label = "CONFLICTING SOURCES"
        title = "Conflicting official notices found"
    elif bundle.retrieval_status == "snippet_only_evidence":
        status = "partial"
        badge_label = "SNIPPETS ONLY"
        title = "Partial official preview found"
    elif bundle.retrieval_status in ("extraction_failed", "search_failed") and not bundle.has_search_snippet_evidence:
        status = "unconfirmed"
        badge_label = "SOURCE UNAVAILABLE"
        title = "Official portal could not be reached"
    else:
        status = "unconfirmed"
        badge_label = "INSUFFICIENT EVIDENCE"
        title = "Official answer not confirmed yet"

    heading_map: dict[LanguageCode, str] = {
        "en": "Official Guidance Summary",
        "hi": "आधिकारिक मार्गदर्शन सारांश",
        "hinglish": "Official Guidance Summary",
    }

    simple_problem, simple_outcome = _build_simple_citizen_copy(bundle, response_language)
    explanation = f"{simple_problem} {simple_outcome}".strip()

    limitations: list[str] = [ai_status_notice, bundle.status_message]
    if bundle.rejected_unapproved_urls_count > 0:
        limitations.append(
            f"Filtered out {bundle.rejected_unapproved_urls_count} unapproved or non-official URL(s)."
        )
    if bundle.duplicate_sources_removed > 0:
        limitations.append(
            f"Removed {bundle.duplicate_sources_removed} duplicate search/page result(s)."
        )
    if bundle.has_conflicting_evidence:
        limitations.extend(bundle.conflict_notes)
    if bundle.retrieval_status == "snippet_only_evidence":
        limitations.append(
            "Only official search previews were available because the full page could not be opened."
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
    if bundle.has_conflicting_evidence:
        warning_parts.append(
            "Official notices disagreed; check the official .gov.in portal directly before acting."
        )
    elif bundle.retrieval_status in ("no_search_results", "insufficient_evidence", "extraction_failed"):
        warning_parts.append(
            "Official evidence is insufficient or unavailable for this query. Please check the official .gov.in portal directly."
        )
    elif bundle.retrieval_status == "snippet_only_evidence":
        warning_parts.append(
            "Only a short preview could be read; confirm complete details on the official link directly."
        )
    warning_parts.append(PRIVACY_NOTICE)
    warning_text = " ".join(warning_parts)

    structured = _build_structured_evidence_only_rescue(
        bundle,
        short_explanation=simple_problem,
    )
    if structured.evidence_summary.what_sources_confirm == bundle.status_message or (
        bundle.retrieval_status in ("sufficient_evidence", "snippet_only_evidence")
    ):
        structured.evidence_summary = structured.evidence_summary.model_copy(
            update={"what_sources_confirm": simple_outcome}
        )

    required_details = (
        "Suggested clarifications: " + " ".join(structured.evidence_status.clarification_questions)
        if structured.evidence_status.clarification_questions
        else structured.required_documents_or_conditions.status_note
    )

    checked_utc = (
        datetime.now(timezone.utc).replace(microsecond=0).strftime("%d %b %Y, %H:%M UTC")
    )

    timeline_steps = _build_live_timeline_steps(
        bundle=bundle,
        detected_language=detected_language,
        final_detail=f"Evidence status: {structured.evidence_status.label}",
        final_status="done" if status == "supported" else "active",
    )

    return RescueResponse(
        mode="live_evidence_only",
        demo_mode=False,
        demo_notice="LIVE EVIDENCE-ONLY MODE — AI DISABLED",
        gemini_enabled=False,
        openrouter_enabled=False,
        ai_provider="none",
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
        assistant_message=simple_outcome,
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
        structured_rescue=structured,
    )


async def generate_live_rescue_plan(
    request: RescueRequest,
    *,
    search_transport: Optional[httpx.AsyncBaseTransport] = None,
    ai_overview_transport: Optional[httpx.AsyncBaseTransport] = None,
    scrape_transport: Optional[httpx.AsyncBaseTransport] = None,
    gemini_generate_fn: Optional[Callable[[str, str, str], Any]] = None,
    openrouter_generate_fn: Optional[Callable[[str, str, str], Any]] = None,
) -> RescueResponse:
    """
    Execute the complete live rescue workflow:
    User Question -> Scrapingdog Search + Google AI Overview -> Official Domain Validation ->
    Webpage Extraction -> Evidence Pipeline ->
    OpenRouter (alternative) OR Gemini synthesis (when enabled) OR Evidence-Only Response.
    """
    if request.demo_mode:
        return _generate_demo_rescue_plan(request)

    detected = detect_language(request.question)
    response_language = request.language or detected

    bundle = await build_evidence_bundle(
        request.question,
        search_transport=search_transport,
        ai_overview_transport=ai_overview_transport,
        scrape_transport=scrape_transport,
    )

    if bundle.retrieval_status == "search_failed":
        raise ScrapingdogServiceError(
            bundle.status_message or "Live search service failed.",
            status_code=bundle.search_error_status_code or 502,
        )

    provider = resolve_active_ai_provider()
    if provider is None:
        return _map_evidence_only_bundle_to_response(
            bundle=bundle,
            detected_language=detected,
            response_language=response_language,
        )

    if provider == "openrouter":
        plan, model_used = await synthesize_openrouter_rescue_plan(
            bundle,
            response_language=response_language,
            generate_fn=openrouter_generate_fn,
        )
    else:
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
        provider=provider,
    )


def generate_rescue_plan(request: RescueRequest) -> RescueResponse:
    """Synchronous entry point preserved explicitly for explicit DEMO MODE callers."""
    return _generate_demo_rescue_plan(request)
