import re
from typing import Literal, Optional

from pydantic import BaseModel

PortalSupportTier = Literal["mvp_supported", "planned"]


class PortalDefinition(BaseModel):
    """Canonical metadata for a public-service portal in the Portal Registry."""

    id: str
    name: str
    official_url: str
    trusted_domains: tuple[str, ...]
    support_tier: PortalSupportTier
    support_note: str
    supported_services: tuple[str, ...]
    common_problem_categories: tuple[str, ...]
    required_context: tuple[str, ...]
    aliases: tuple[str, ...]


PORTAL_REGISTRY: tuple[PortalDefinition, ...] = (
    PortalDefinition(
        id="nsp",
        name="National Scholarship Portal (NSP)",
        official_url="https://scholarships.gov.in/",
        trusted_domains=("scholarships.gov.in", "nsp.gov.in"),
        support_tier="mvp_supported",
        support_note="Primary MVP supported portal for guided troubleshooting.",
        supported_services=(
            "One Time Registration (OTR)",
            "Face Authentication",
            "Scholarship Application & Renewal",
            "Application Status & Grievance",
        ),
        common_problem_categories=(
            "OTR face authentication errors",
            "AadhaarFaceRD / biometric lock issues",
            "Application verification & payment status",
            "Scholarship deadlines & scheme eligibility",
        ),
        required_context=("scheme", "academic_year"),
        aliases=(
            "nsp",
            "national scholarship",
            "scholarships.gov.in",
            "otr",
            "scholarship",
            "छात्रवृत्ति",
            "एनएसपी",
        ),
    ),
    PortalDefinition(
        id="parivahan",
        name="Parivahan / Sarathi",
        official_url="https://parivahan.gov.in/",
        trusted_domains=(
            "parivahan.gov.in",
            "sarathi.parivahan.gov.in",
            "vahan.parivahan.gov.in",
        ),
        support_tier="planned",
        support_note="Planned portal integration; state and RTO workflows vary.",
        supported_services=(
            "Driving Licence Renewal",
            "Learner & Driving Licence Services",
            "Vehicle Registration (Vahan)",
            "Application & Fee Payment Status",
        ),
        common_problem_categories=(
            "Driving licence renewal & slot booking",
            "RTO verification delays",
            "Fee payment reconciliation",
            "Document upload & e-KYC",
        ),
        required_context=("state", "rto"),
        aliases=(
            "parivahan",
            "sarathi",
            "vahan",
            "driving licence",
            "driving license",
            "learner licence",
            "dl renewal",
            "rto",
            "परिवहन",
            "ड्राइविंग लाइसेंस",
        ),
    ),
    PortalDefinition(
        id="pm_kisan",
        name="PM-KISAN",
        official_url="https://pmkisan.gov.in/",
        trusted_domains=("pmkisan.gov.in",),
        support_tier="planned",
        support_note="Planned portal integration; service context is required.",
        supported_services=(
            "e-KYC (OTP / Biometric)",
            "Beneficiary Status",
            "New Farmer Registration",
            "Land Seeding & Helpdesk",
        ),
        common_problem_categories=(
            "PM-KISAN e-KYC problems",
            "Land seeding & Aadhaar bank seeding status",
            "Installment / FTO status",
            "Farmer registration updates",
        ),
        required_context=("service", "state"),
        aliases=(
            "pm-kisan",
            "pm kisan",
            "pmkisan",
            "kisan",
            "farmer scheme",
            "किसान",
        ),
    ),
    PortalDefinition(
        id="uidai",
        name="UIDAI",
        official_url="https://uidai.gov.in/",
        trusted_domains=("uidai.gov.in", "myaadhaar.uidai.gov.in"),
        support_tier="planned",
        support_note="Planned portal integration; official UIDAI self-service links only.",
        supported_services=(
            "myAadhaar Biometric Lock / Unlock",
            "Aadhaar Authentication History",
            "Update Status Check",
            "AadhaarFaceRD Guidance",
        ),
        common_problem_categories=(
            "Biometric lock / unlock",
            "Authentication & OTP failures",
            "Demographic / address update status",
            "AadhaarFaceRD app compatibility",
        ),
        required_context=("service",),
        aliases=(
            "uidai",
            "myaadhaar",
            "aadhaar",
            "aadhar",
            "aadhaarfacerd",
            "biometric lock",
            "आधार",
        ),
    ),
    PortalDefinition(
        id="income_tax",
        name="Income Tax Portal",
        official_url="https://www.incometax.gov.in/",
        trusted_domains=(
            "incometax.gov.in",
            "www.incometax.gov.in",
            "eportal.incometax.gov.in",
        ),
        support_tier="planned",
        support_note="Planned portal integration; never handle tax passwords or PAN secrets.",
        supported_services=(
            "PAN-Aadhaar Linking Status",
            "ITR e-Filing & e-Verification",
            "Refund Status",
            "Grievance & Rectification",
        ),
        common_problem_categories=(
            "PAN-Aadhaar link status",
            "PAN correction / status routing",
            "ITR e-verification issues",
            "Refund & intimation status",
        ),
        required_context=("service",),
        aliases=(
            "income tax",
            "incometax",
            "eportal",
            "itr",
            "pan-aadhaar",
            "pan card",
            "pan correction",
            "आयकर",
            "पैन",
        ),
    ),
    PortalDefinition(
        id="umang",
        name="UMANG",
        official_url="https://web.umang.gov.in/",
        trusted_domains=("web.umang.gov.in", "umang.gov.in"),
        support_tier="planned",
        support_note="Planned portal integration; aggregates multiple department services.",
        supported_services=(
            "Unified Central & State Services",
            "EPFO & Pension Services",
            "DigiLocker & Certificate Access",
            "Department Status Lookup",
        ),
        common_problem_categories=(
            "Service availability on UMANG",
            "MPIN / login troubleshooting",
            "Department backend sync errors",
        ),
        required_context=("service",),
        aliases=("umang", "उमंग"),
    ),
)

_PORTALS_BY_ID: dict[str, PortalDefinition] = {
    portal.id: portal for portal in PORTAL_REGISTRY
}


def list_portals() -> list[PortalDefinition]:
    """Return all registered portals in canonical order."""
    return list(PORTAL_REGISTRY)


def get_portal(portal_id: str) -> Optional[PortalDefinition]:
    """Look up a registered portal by ID."""
    return _PORTALS_BY_ID.get(portal_id.strip().lower())


def get_mvp_portals() -> list[PortalDefinition]:
    """Return portals explicitly marked as MVP supported."""
    return [p for p in PORTAL_REGISTRY if p.support_tier == "mvp_supported"]


def get_planned_portals() -> list[PortalDefinition]:
    """Return portals marked as planned / future integrations."""
    return [p for p in PORTAL_REGISTRY if p.support_tier == "planned"]


def _alias_matches(normalized_text: str, alias: str) -> bool:
    """Use strict word boundaries for short ASCII acronyms like 'nsp', 'otr', or 'rto'."""
    if alias.isascii() and len(alias) <= 4 and " " not in alias:
        return bool(re.search(rf"(?<!\w){re.escape(alias)}(?!\w)", normalized_text))
    return alias in normalized_text


def detect_portal_from_text(text: str) -> Optional[PortalDefinition]:
    """
    Match a user question against portal aliases.
    Checks specific/primary portals before generic helper portals so queries like
    'NSP Aadhaar face authentication error 904' resolve to NSP.
    """
    normalized = text.strip().lower()
    if not normalized:
        return None

    for portal in PORTAL_REGISTRY:
        if any(_alias_matches(normalized, alias) for alias in portal.aliases):
            return portal
    return None
