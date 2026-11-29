import re

from knowledge.privacy import PRIVACY_NOTICE
from knowledge.query_planner import (
    QueryContextInput,
    SearchIntentPlan,
    build_search_intent,
)
from knowledge.source_validator import validate_official_url
from schemas.rescue import (
    ChecklistStepSchema,
    LanguageCode,
    OfficialSourceSchema,
    RescueRequest,
    RescueResponse,
    TimelineStepSchema,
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
            "DEMO MODE — NOT LIVE: नीचे NSP Error 904 का सैंपल रेस्क्यू प्लान दिखाया गया है। लाइव खोज और सत्यापन अभी जुड़े नहीं हैं।",
        ),
        "hinglish": (
            "Explanation (Hinglish · Demo Preview)",
            "Yeh ek DEMO MODE example hai. NSP OTR face authentication mein Error 904 tab aata hai jab phone mein AadhaarFaceRD app purana ho ya Aadhaar biometric lock on ho. Niche diye gaye sample steps dekhein.",
            "DEMO MODE — NOT LIVE: Mainne NSP Error 904 ka illustrative sample rescue plan load kiya hai. Live Gemini aur Scrapingdog verification abhi connected nahi hai.",
        ),
        "en": (
            "Explanation (English · Demo Preview)",
            "This is a DEMO MODE example. Error 904 during NSP OTR face authentication commonly occurs when the AadhaarFaceRD app is outdated or Aadhaar biometrics are locked. Review the sample steps below.",
            "DEMO MODE — NOT LIVE: Loaded the illustrative NSP Error 904 sample rescue plan. Live Gemini and Scrapingdog verification are not connected yet.",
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
                detail="Skipped in DEMO MODE (not connected)",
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
                detail="Live verification pending external API setup",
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
    """
    Return an honest, non-fabricated response for non-sample queries until
    Gemini and Scrapingdog are integrated, surfacing portal tier and safe clarifications.
    """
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
        "Because Gemini and Scrapingdog APIs are not connected yet, PortalRescue AI "
        "does not generate unverified steps or fabricated official citations."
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
        title="Live source verification not connected yet",
        explanation_heading="Demo Mode Notice",
        explanation=explanation,
        assistant_message=(
            "DEMO MODE — NOT LIVE: Backend prepared your privacy-safe search intent, "
            "but live Gemini and Scrapingdog search are not connected yet. No unverified guidance was fabricated."
            f"{clarification_note}"
        ),
        timeline_timestamp="DEMO MODE · Live APIs not connected",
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
                detail="Not connected in DEMO MODE",
                status="pending",
            ),
            TimelineStepSchema(
                id="c4",
                title="4. Fetching official webpages",
                detail="No external fetch executed",
                status="pending",
            ),
            TimelineStepSchema(
                id="c5",
                title="5. Checking relevance & dates",
                detail="Requires live official sources",
                status="pending",
            ),
            TimelineStepSchema(
                id="c6",
                title="6. Preparing rescue plan",
                detail="Withheld — live verification required",
                status="pending",
            ),
        ],
        checklist=[],
        required_details=(
            "Live official document requirements will appear once Scrapingdog and Gemini verification are connected."
        ),
        warning_text=warning_text,
        sources=[],
    )


def generate_rescue_plan(request: RescueRequest) -> RescueResponse:
    """
    Orchestrate rescue plan generation using the modular knowledge & rules layer.
    Currently serves DEMO MODE responses cleanly so real Gemini + Scrapingdog
    services can plug in without changing API contracts.
    """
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
