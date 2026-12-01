import re
from typing import Literal, Optional

from pydantic import BaseModel, Field

from knowledge.portal_registry import (
    PortalDefinition,
    detect_portal_from_text,
    get_portal,
)
from knowledge.privacy import (
    PRIVACY_NOTICE,
    detect_sensitive_user_data,
    filter_safe_clarifications,
    redact_sensitive_text,
)

PortalTierOrUnknown = Literal["mvp_supported", "planned", "unknown"]

_ERROR_CODE_PATTERN = re.compile(
    r"(?:error(?:\s*code)?|err|code|त्रुटि|एरर)\s*[:#-]?\s*([A-Za-z]?\d{2,5}|[A-Za-z]+-\d{2,5})\b",
    re.IGNORECASE,
)
_TRAILING_ERROR_CODE_PATTERN = re.compile(
    r"\b([A-Za-z]?\d{2,5})\s*(?:error|err|त्रुटि|एरर)\b",
    re.IGNORECASE,
)
_SPECIFIC_SYMPTOM_TOKENS = (
    "otp",
    "biometric",
    "facerd",
    "face auth",
    "face authentication",
    "login",
    "mpin",
    "status",
    "payment",
    "dbt",
    "pfms",
    "refund",
    "link",
    "linking",
    "update",
    "renewal",
    "installment",
    "land",
    "deadline",
    "last date",
    "eligibility",
    "blocked",
    "failed",
    "timeout",
    "verify",
    "verification",
    "ekyc",
    "e-kyc",
    "locked",
    "unlock",
    "registration",
    "grievance",
    "correction",
    "त्रुटि",
    "एरर",
    "भुगतान",
    "केवाईसी",
)
_ACADEMIC_YEAR_PATTERN = re.compile(
    r"\b(20\d{2}\s*[-/]\s*(?:20)?\d{2})\b"
)
_RTO_CODE_PATTERN = re.compile(r"\b([A-Z]{2}[-\s]?\d{1,2})\b")

_INDIAN_STATES: tuple[str, ...] = (
    "Andhra Pradesh",
    "Arunachal Pradesh",
    "Assam",
    "Bihar",
    "Chhattisgarh",
    "Delhi",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jammu and Kashmir",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Ladakh",
    "Madhya Pradesh",
    "Maharashtra",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Odisha",
    "Puducherry",
    "Punjab",
    "Rajasthan",
    "Sikkim",
    "Tamil Nadu",
    "Telangana",
    "Tripura",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal",
)

_STATE_ABBREVIATIONS: dict[str, str] = {
    "up": "Uttar Pradesh",
    "mp": "Madhya Pradesh",
    "mh": "Maharashtra",
    "dl": "Delhi",
    "tn": "Tamil Nadu",
    "wb": "West Bengal",
    "rj": "Rajasthan",
    "gj": "Gujarat",
    "ka": "Karnataka",
    "ap": "Andhra Pradesh",
    "ts": "Telangana",
    "hp": "Himachal Pradesh",
    "uk": "Uttarakhand",
    "jk": "Jammu and Kashmir",
}

_NSP_DEADLINE_KEYWORDS = (
    "deadline",
    "last date",
    "due date",
    "closing date",
    "extend",
    "extended",
    "kab tak",
    "tarikh",
    "अंतिम तिथि",
    "आखिरी तारीख",
    "eligibility",
    "merit list",
)


class QueryContextInput(BaseModel):
    """Input context passed to the Query Planning module."""

    question: str
    portal_id: Optional[str] = None
    service: Optional[str] = None
    error_code: Optional[str] = None
    state: Optional[str] = None
    rto: Optional[str] = None
    scheme: Optional[str] = None
    academic_year: Optional[str] = None


class SearchIntentPlan(BaseModel):
    """Structured search intent produced without calling external APIs."""

    portal_id: Optional[str] = None
    portal_name: Optional[str] = None
    portal_support_tier: PortalTierOrUnknown = "unknown"
    is_mvp_supported: bool = False
    allowed_domains: list[str] = Field(default_factory=list)
    service: Optional[str] = None
    problem_category: Optional[str] = None
    error_code: Optional[str] = None
    state: Optional[str] = None
    rto: Optional[str] = None
    scheme: Optional[str] = None
    academic_year: Optional[str] = None
    original_question: str
    planned_queries: list[str] = Field(default_factory=list)
    needs_clarification: bool = False
    missing_context: list[str] = Field(default_factory=list)
    clarification_questions: list[str] = Field(default_factory=list)
    sensitive_data_detected: list[str] = Field(default_factory=list)
    privacy_warnings: list[str] = Field(default_factory=list)


def _extract_error_code(text: str) -> Optional[str]:
    match = _ERROR_CODE_PATTERN.search(text)
    if match:
        return match.group(1)
    trailing = _TRAILING_ERROR_CODE_PATTERN.search(text)
    if trailing:
        candidate = trailing.group(1)
        if not re.fullmatch(r"20\d{2}", candidate):
            return candidate
    return None


def _extract_problem_category(
    text: str,
    portal: Optional[PortalDefinition],
    service: Optional[str],
    error_code: Optional[str],
) -> str:
    lowered = text.lower()
    if any(k in lowered for k in ("face auth", "face authentication", "facerd", "biometric", "बायोमेट्रिक", "फेस")):
        return "Face Authentication / Biometric Error"
    if any(k in lowered for k in ("e-kyc", "ekyc", "otp", "aadhaar auth", "केवाईसी")):
        return "e-KYC / Aadhaar Verification"
    if any(k in lowered for k in ("dbt", "pfms", "payment", "installment", "refund", "fee", "भुगतान", "किस्त")):
        return "Payment / DBT / Fee Reconciliation"
    if any(kw in lowered for kw in _NSP_DEADLINE_KEYWORDS):
        return "Deadlines & Eligibility"
    if any(k in lowered for k in ("otr", "registration", "renewal", "correction", "update", "link", "linking")):
        return "Registration, Linking, or Renewal"
    if any(k in lowered for k in ("status", "pending", "grievance", "rejected", "verification")):
        return "Application Status & Grievance"
    if error_code or any(k in lowered for k in ("login", "mpin", "server", "timeout", "down", "blocked")):
        return "Portal Access / Technical Error"
    if service:
        return service
    if portal is not None:
        return "General Portal Troubleshooting"
    return "Unidentified Portal / Ambiguous Query"


def _extract_academic_year(text: str) -> Optional[str]:
    match = _ACADEMIC_YEAR_PATTERN.search(text)
    return match.group(1).replace(" ", "") if match else None


def _extract_state(text: str) -> Optional[str]:
    lowered = text.lower()
    for state in _INDIAN_STATES:
        if state.lower() in lowered:
            return state
    for abbr, full_name in _STATE_ABBREVIATIONS.items():
        if re.search(rf"\b{abbr}\b", lowered):
            return full_name
    return None


def _extract_rto(text: str) -> Optional[str]:
    match = _RTO_CODE_PATTERN.search(text.upper())
    if match:
        return match.group(1).replace(" ", "")
    return None


def _extract_scheme(text: str) -> Optional[str]:
    lowered = text.lower()
    known_schemes = (
        ("post matric", "Post Matric Scholarship"),
        ("pre matric", "Pre Matric Scholarship"),
        ("merit-cum-means", "Merit-cum-Means Scholarship"),
        ("merit cum means", "Merit-cum-Means Scholarship"),
        ("central sector", "Central Sector Scheme of Scholarships"),
        ("pm-yasasvi", "PM-YASASVI Scholarship"),
        ("ishan uday", "Ishan Uday Scholarship"),
        ("pragati", "Pragati Scholarship"),
        ("saksham", "Saksham Scholarship"),
        ("pm-kisan", "PM-KISAN"),
        ("pm kisan", "PM-KISAN"),
    )
    for needle, canonical in known_schemes:
        if needle in lowered:
            return canonical
    return None


def _extract_service(text: str, portal: Optional[PortalDefinition]) -> Optional[str]:
    lowered = text.lower()
    if portal is None:
        return None

    service_rules: dict[str, tuple[tuple[str, str], ...]] = {
        "nsp": (
            ("face auth", "Face Authentication"),
            ("face authentication", "Face Authentication"),
            ("फेस ऑथेंटिकेशन", "Face Authentication"),
            ("otr", "One Time Registration (OTR)"),
            ("renewal", "Scholarship Application & Renewal"),
            ("payment", "Application Status & Grievance"),
            ("grievance", "Application Status & Grievance"),
            ("status", "Application Status & Grievance"),
        ),
        "parivahan": (
            ("dl renewal", "Driving Licence Renewal"),
            ("driving licence renewal", "Driving Licence Renewal"),
            ("driving license renewal", "Driving Licence Renewal"),
            ("renewal", "Driving Licence Renewal"),
            ("learner", "Learner & Driving Licence Services"),
            ("driving", "Learner & Driving Licence Services"),
            ("vahan", "Vehicle Registration (Vahan)"),
            ("rc", "Vehicle Registration (Vahan)"),
            ("fee", "Application & Fee Payment Status"),
            ("status", "Application & Fee Payment Status"),
        ),
        "pm_kisan": (
            ("e-kyc", "e-KYC (OTP / Biometric)"),
            ("ekyc", "e-KYC (OTP / Biometric)"),
            ("land seeding", "Land Seeding & Helpdesk"),
            ("beneficiary", "Beneficiary Status"),
            ("installment", "Beneficiary Status"),
            ("payment", "Beneficiary Status"),
            ("status", "Beneficiary Status"),
            ("registration", "New Farmer Registration"),
            ("register", "New Farmer Registration"),
        ),
        "uidai": (
            ("biometric lock", "myAadhaar Biometric Lock / Unlock"),
            ("unlock", "myAadhaar Biometric Lock / Unlock"),
            ("facerd", "AadhaarFaceRD Guidance"),
            ("update", "Update Status Check"),
            ("otp", "Aadhaar Authentication History"),
            ("authentication", "Aadhaar Authentication History"),
        ),
        "income_tax": (
            ("pan-aadhaar", "PAN-Aadhaar Linking Status"),
            ("linking", "PAN-Aadhaar Linking Status"),
            ("pan correction", "PAN Correction / Status"),
            ("pan", "PAN Correction / Status"),
            ("itr", "ITR e-Filing & e-Verification"),
            ("refund", "Refund Status"),
            ("grievance", "Grievance & Rectification"),
        ),
        "umang": (
            ("epfo", "EPFO & Pension Services"),
            ("pension", "EPFO & Pension Services"),
            ("digilocker", "DigiLocker & Certificate Access"),
            ("mpin", "MPIN / Login Recovery"),
            ("status", "Department Status Lookup"),
        ),
    }

    for keyword, label in service_rules.get(portal.id, ()):
        if keyword in lowered:
            return label
    return None


def _evaluate_clarifications(
    portal: Optional[PortalDefinition],
    redacted_question: str,
    service: Optional[str],
    error_code: Optional[str],
    state: Optional[str],
    rto: Optional[str],
    scheme: Optional[str],
    academic_year: Optional[str],
) -> tuple[list[str], list[str]]:
    missing: list[str] = []
    questions: list[str] = []

    if portal is None:
        missing.append("portal")
        questions.append(
            "Which Indian government portal or scheme is your problem about (such as NSP, Parivahan, PM-KISAN, UIDAI, Income Tax, or UMANG)?"
        )
        return missing, filter_safe_clarifications(questions)

    lowered = redacted_question.lower()

    if portal.id == "parivahan":
        if not state:
            missing.append("state")
        if not rto:
            missing.append("rto")
        if missing:
            questions.append(
                "Which state and RTO office is your Parivahan or Sarathi request for?"
            )

    elif portal.id == "nsp":
        asks_deadline_or_scheme = any(kw in lowered for kw in _NSP_DEADLINE_KEYWORDS)
        if asks_deadline_or_scheme:
            if not scheme:
                missing.append("scheme")
            if not academic_year:
                missing.append("academic_year")
            if missing:
                questions.append(
                    "Which scholarship scheme and academic year (for example, 2026-27) are you checking?"
                )

    elif portal.id == "pm_kisan":
        if not service:
            missing.append("service")
            questions.append(
                "Which PM-KISAN service do you need help with (such as e-KYC, beneficiary status, land seeding, or new registration)?"
            )

    # For any identified portal where query gives neither service, error code, nor a specific symptom
    if (
        not missing
        and service is None
        and error_code is None
        and not any(token in lowered for token in _SPECIFIC_SYMPTOM_TOKENS)
    ):
        missing.append("error_or_symptom")
        questions.append(
            "What exact error code or on-screen message are you seeing on this portal?"
        )

    return missing, filter_safe_clarifications(questions)


def _build_planned_queries(
    portal: Optional[PortalDefinition],
    redacted_question: str,
    service: Optional[str],
    error_code: Optional[str],
    state: Optional[str],
    scheme: Optional[str],
    academic_year: Optional[str],
) -> list[str]:
    if portal is None:
        return [redacted_question]

    primary_domain = portal.trusted_domains[0]
    parts: list[str] = [f"site:{primary_domain}", portal.name]

    if service:
        parts.append(service)
    if error_code:
        parts.append(f"error {error_code}")
    if scheme and scheme.lower() not in portal.name.lower():
        parts.append(scheme)
    if academic_year:
        parts.append(academic_year)
    if state:
        parts.append(state)

    structured_query = " ".join(parts)
    queries = [structured_query]

    # Include a secondary official-domain query preserving original user terms.
    fallback_query = f"site:{primary_domain} {redacted_question}".strip()
    if fallback_query.lower() != structured_query.lower():
        queries.append(fallback_query)

    return queries


def build_search_intent(context: QueryContextInput) -> SearchIntentPlan:
    """
    Build a structured, privacy-safe search intent from user input and optional context.
    Does not call Gemini or Scrapingdog or fabricate guidance.
    """
    sensitive_found = detect_sensitive_user_data(context.question)
    redacted_question = redact_sensitive_text(context.question.strip())

    privacy_warnings: list[str] = []
    if sensitive_found:
        privacy_warnings.append(
            f"Sensitive details ({', '.join(sensitive_found)}) were redacted. {PRIVACY_NOTICE}"
        )

    portal: Optional[PortalDefinition] = None
    if context.portal_id:
        portal = get_portal(context.portal_id)
    if portal is None:
        portal = detect_portal_from_text(redacted_question)

    service = context.service or _extract_service(redacted_question, portal)
    error_code = context.error_code or _extract_error_code(redacted_question)
    problem_category = _extract_problem_category(
        redacted_question, portal, service, error_code
    )
    state = context.state or _extract_state(redacted_question)
    rto = context.rto or _extract_rto(redacted_question)
    scheme = context.scheme or _extract_scheme(redacted_question)
    academic_year = context.academic_year or _extract_academic_year(redacted_question)

    missing_context, clarification_questions = _evaluate_clarifications(
        portal=portal,
        redacted_question=redacted_question,
        service=service,
        error_code=error_code,
        state=state,
        rto=rto,
        scheme=scheme,
        academic_year=academic_year,
    )

    planned_queries = _build_planned_queries(
        portal=portal,
        redacted_question=redacted_question,
        service=service,
        error_code=error_code,
        state=state,
        scheme=scheme,
        academic_year=academic_year,
    )

    portal_tier: PortalTierOrUnknown = (
        portal.support_tier if portal is not None else "unknown"
    )

    return SearchIntentPlan(
        portal_id=portal.id if portal else None,
        portal_name=portal.name if portal else None,
        portal_support_tier=portal_tier,
        is_mvp_supported=portal_tier == "mvp_supported",
        allowed_domains=list(portal.trusted_domains) if portal else [],
        service=service,
        problem_category=problem_category,
        error_code=error_code,
        state=state,
        rto=rto,
        scheme=scheme,
        academic_year=academic_year,
        original_question=redacted_question,
        planned_queries=planned_queries,
        needs_clarification=len(missing_context) > 0,
        missing_context=missing_context,
        clarification_questions=clarification_questions,
        sensitive_data_detected=sensitive_found,
        privacy_warnings=privacy_warnings,
    )
