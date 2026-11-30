import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from knowledge.portal_registry import (  # noqa: E402
    get_mvp_portals,
    get_planned_portals,
    get_portal,
    list_portals,
)
from knowledge.privacy import (  # noqa: E402
    detect_sensitive_user_data,
    filter_safe_clarifications,
    prompt_requests_sensitive_data,
    redact_sensitive_text,
    safe_log_payload,
)
from knowledge.query_planner import (  # noqa: E402
    QueryContextInput,
    build_search_intent,
)
from knowledge.source_validator import validate_official_url  # noqa: E402
from main import app  # noqa: E402

client = TestClient(app)


def test_portal_registry_contains_six_portals_and_distinguishes_mvp() -> None:
    portals = list_portals()
    assert {p.id for p in portals} == {
        "nsp",
        "parivahan",
        "pm_kisan",
        "uidai",
        "income_tax",
        "umang",
    }

    for portal in portals:
        assert portal.official_url.startswith("https://")
        assert len(portal.trusted_domains) >= 1
        assert len(portal.supported_services) >= 1
        assert len(portal.common_problem_categories) >= 1
        assert len(portal.required_context) >= 1

    mvp = get_mvp_portals()
    planned = get_planned_portals()
    assert [p.id for p in mvp] == ["nsp"]
    assert len(planned) == 5
    assert get_portal("parivahan") is not None


def test_source_validator_accepts_official_domains_and_blocks_lookalikes() -> None:
    assert validate_official_url("https://scholarships.gov.in/", portal_id="nsp").is_valid
    assert validate_official_url("https://sarathi.parivahan.gov.in/sarathiservice/").is_valid
    assert validate_official_url("https://myaadhaar.uidai.gov.in/").is_valid

    # Cross-portal domain mismatch must fail when scoped to a portal
    assert not validate_official_url("https://pmkisan.gov.in/", portal_id="nsp").is_valid

    malicious_or_lookalike_urls = [
        "",
        "http://scholarships.gov.in/",
        "javascript:alert(1)",
        "https://scholarships.gov.in.evil.com/login",
        "https://fakescholarships.gov.in/",
        "https://scholarships-gov.in/",
        "https://scholarships.gov.in@evil.com/phish",
        "https://127.0.0.1/admin",
        "https://xn--scholarships-8qa.gov.in/",
        "https://scholarships.gov.in:8443/test",
    ]
    for bad_url in malicious_or_lookalike_urls:
        result = validate_official_url(bad_url)
        assert not result.is_valid, f"Expected rejection for {bad_url}"


def test_query_planner_extracts_fields_and_builds_site_scoped_queries() -> None:
    plan = build_search_intent(
        QueryContextInput(
            question="NSP mein face authentication error 904 aa raha hai. Kya karun?"
        )
    )
    assert plan.portal_id == "nsp"
    assert plan.is_mvp_supported is True
    assert plan.portal_support_tier == "mvp_supported"
    assert plan.service == "Face Authentication"
    assert plan.error_code == "904"
    assert plan.needs_clarification is False
    assert any(q.startswith("site:scholarships.gov.in") for q in plan.planned_queries)


def test_clarification_rules_for_parivahan_nsp_deadlines_and_pm_kisan() -> None:
    # 1. Parivahan missing state and RTO
    parivahan_missing = build_search_intent(
        QueryContextInput(question="Driving licence renewal process online kya hai?")
    )
    assert parivahan_missing.portal_id == "parivahan"
    assert parivahan_missing.is_mvp_supported is False
    assert parivahan_missing.portal_support_tier == "planned"
    assert parivahan_missing.needs_clarification is True
    assert set(parivahan_missing.missing_context) == {"state", "rto"}

    # Parivahan with state and RTO provided
    parivahan_complete = build_search_intent(
        QueryContextInput(
            question="Driving licence renewal in Maharashtra MH12 RTO"
        )
    )
    assert parivahan_complete.state == "Maharashtra"
    assert parivahan_complete.rto == "MH12"
    assert parivahan_complete.needs_clarification is False

    # 2. Scholarship deadline without scheme/academic year
    nsp_deadline_missing = build_search_intent(
        QueryContextInput(question="NSP scholarship last date kab tak hai?")
    )
    assert nsp_deadline_missing.portal_id == "nsp"
    assert nsp_deadline_missing.needs_clarification is True
    assert set(nsp_deadline_missing.missing_context) == {"scheme", "academic_year"}

    nsp_deadline_complete = build_search_intent(
        QueryContextInput(
            question="NSP Post Matric scholarship deadline for 2026-27?"
        )
    )
    assert nsp_deadline_complete.scheme == "Post Matric Scholarship"
    assert nsp_deadline_complete.academic_year == "2026-27"
    assert nsp_deadline_complete.needs_clarification is False

    # 3. PM-KISAN missing service context
    pmk_missing = build_search_intent(
        QueryContextInput(question="PM-KISAN portal mein problem aa raha hai")
    )
    assert pmk_missing.portal_id == "pm_kisan"
    assert pmk_missing.is_mvp_supported is False
    assert pmk_missing.needs_clarification is True
    assert pmk_missing.missing_context == ["service"]

    pmk_with_service = build_search_intent(
        QueryContextInput(question="PM-KISAN e-KYC problem aa raha hai")
    )
    assert pmk_with_service.service == "e-KYC (OTP / Biometric)"
    assert pmk_with_service.needs_clarification is False


def test_unknown_portal_is_marked_not_mvp_supported() -> None:
    plan = build_search_intent(
        QueryContextInput(question="How do I pay municipal property tax online?")
    )
    assert plan.portal_id is None
    assert plan.portal_support_tier == "unknown"
    assert plan.is_mvp_supported is False


def test_privacy_safeguards_redact_pii_and_block_sensitive_prompts() -> None:
    raw_input = (
        "My Aadhaar is 1234 5678 9012, OTP is 456789, password: mySecret99, "
        "and bank account 12345678901234 IFSC SBIN0001234"
    )
    detected = detect_sensitive_user_data(raw_input)
    assert set(detected) == {
        "aadhaar_number",
        "otp",
        "password_or_pin",
        "banking_details",
    }

    redacted = redact_sensitive_text(raw_input)
    assert "1234 5678 9012" not in redacted
    assert "456789" not in redacted
    assert "mySecret99" not in redacted
    assert "12345678901234" not in redacted
    assert "SBIN0001234" not in redacted

    logged = safe_log_payload(raw_input)
    assert "1234 5678 9012" not in logged
    assert "mySecret99" not in logged

    # Ensure outgoing prompts asking for sensitive info are detected and filtered
    assert prompt_requests_sensitive_data("Please enter your Aadhaar number.")
    assert prompt_requests_sensitive_data("Share your OTP to continue.")
    assert prompt_requests_sensitive_data("Provide your bank account password.")
    filtered = filter_safe_clarifications(
        [
            "Please enter your Aadhaar number.",
            "Which state and RTO office is your Parivahan request for?",
        ]
    )
    assert filtered == [
        "Which state and RTO office is your Parivahan request for?"
    ]

    # Query planner & /api/rescue must redact PII in response and surface privacy warning
    api_resp = client.post(
        "/api/rescue",
        json={
            "question": "NSP error 904 for Aadhaar 1234 5678 9012 and OTP is 654321",
            "demo_mode": True,
        },
    )
    assert api_resp.status_code == 200
    body = api_resp.json()
    assert "1234 5678 9012" not in body["query"]
    assert "654321" not in body["query"]
    assert "[REDACTED_AADHAAR]" in body["query"]
    assert "redacted" in body["warning_text"].lower()
