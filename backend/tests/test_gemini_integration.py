import asyncio
from pathlib import Path
import sys
from types import SimpleNamespace

from fastapi.testclient import TestClient
import httpx
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
from schemas.evidence import EvidenceBundle, EvidenceItem  # noqa: E402
from schemas.gemini import GeminiRescuePlan, GeminiSolutionStep  # noqa: E402
from schemas.rescue import RescueRequest  # noqa: E402
from services import gemini_service, openrouter_service  # noqa: E402
from services.gemini_service import (  # noqa: E402
    DEFAULT_GEMINI_MODEL,
    GeminiServiceError,
    get_gemini_model_name,
    synthesize_rescue_plan,
)
from services.official_page_service import clear_scrape_cache  # noqa: E402
from services.rescue_service import generate_live_rescue_plan  # noqa: E402
from services.scrapingdog_service import clear_search_cache  # noqa: E402

client = TestClient(main.app)
DUMMY_GEMINI_KEY = "dummy_gemini_secret_key_never_leak_999"
DUMMY_SCRAPINGDOG_KEY = "dummy_scrapingdog_key_never_leak_888"


@pytest.fixture(autouse=True)
def reset_state(monkeypatch: pytest.MonkeyPatch) -> None:
    clear_search_cache()
    clear_scrape_cache()
    monkeypatch.setattr(
        openrouter_service, "BACKEND_ENV_PATH", Path("nonexistent_env_for_gemini_test")
    )
    monkeypatch.setenv("GEMINI_API_KEY", DUMMY_GEMINI_KEY)
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", DUMMY_SCRAPINGDOG_KEY)
    monkeypatch.setenv("OPENROUTER_API_KEY", "")
    monkeypatch.setenv("OPENROUTER_ENABLED", "false")
    monkeypatch.setenv("AI_PROVIDER", "gemini")
    monkeypatch.delenv("GEMINI_ENABLED", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)


def _sample_full_bundle() -> EvidenceBundle:
    return EvidenceBundle(
        user_question="NSP mein face authentication error 904 aa raha hai. Kya karun?",
        detected_portal="National Scholarship Portal (NSP)",
        detected_portal_id="nsp",
        portal_support_tier="mvp_supported",
        detected_error_code="904",
        search_query_used='site:scholarships.gov.in "Error 904"',
        retrieval_status="sufficient_evidence",
        has_full_webpage_evidence=True,
        has_search_snippet_evidence=True,
        search_snippets=[
            EvidenceItem(
                user_question="NSP mein face authentication error 904 aa raha hai. Kya karun?",
                detected_portal="National Scholarship Portal (NSP)",
                detected_error_code="904",
                official_source_url="https://scholarships.gov.in/student-announcements",
                normalized_domain="scholarships.gov.in",
                page_title="NSP Student Announcements",
                extracted_content="Update UIDAI AadhaarFaceRD App from PlayStore.",
                evidence_type="search_snippet",
                retrieval_status="snippet_only",
                content_trust_level="untrusted_search_snippet",
            )
        ],
        webpage_evidence=[
            EvidenceItem(
                user_question="NSP mein face authentication error 904 aa raha hai. Kya karun?",
                detected_portal="National Scholarship Portal (NSP)",
                detected_error_code="904",
                official_source_url="https://scholarships.gov.in/student-announcements",
                normalized_domain="scholarships.gov.in",
                page_title="NSP Student Announcements",
                extracted_content=(
                    "Dear Student, if you are getting error 904 while doing face authentication, "
                    "kindly update UIDAI AadhaarFaceRD App from PlayStore."
                ),
                evidence_type="full_webpage",
                retrieval_status="extracted",
                content_trust_level="untrusted_external_webpage",
                publication_date="Mon, 26 Oct 2026 10:00:00 GMT",
                headings=["Face Authentication Error 904"],
                instructions=["Update UIDAI AadhaarFaceRD App from PlayStore."],
            )
        ],
        status_message="Extracted full webpage evidence from 1 official page(s).",
    )


def test_gemini_model_default_and_env_override(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        gemini_service, "BACKEND_ENV_PATH", Path("nonexistent_env_for_test")
    )
    assert get_gemini_model_name() == DEFAULT_GEMINI_MODEL
    assert DEFAULT_GEMINI_MODEL == "gemini-3.8-flash"

    monkeypatch.setenv("GEMINI_MODEL", "gemini-2.5-flash")
    assert get_gemini_model_name() == "gemini-2.5-flash"


def test_gemini_skips_model_call_when_no_evidence_available() -> None:
    call_count = 0

    def should_not_be_called(_m: str, _s: str, _u: str):
        nonlocal call_count
        call_count += 1
        return SimpleNamespace(text="{}")

    empty_bundle = EvidenceBundle(
        user_question="NSP unknown error 99999",
        detected_portal="National Scholarship Portal (NSP)",
        detected_portal_id="nsp",
        portal_support_tier="mvp_supported",
        retrieval_status="no_search_results",
        has_full_webpage_evidence=False,
        has_search_snippet_evidence=False,
        status_message="No search results were returned for the official query.",
    )

    plan, model_used = asyncio.run(
        synthesize_rescue_plan(
            empty_bundle,
            response_language="en",
            generate_fn=should_not_be_called,
        )
    )
    assert call_count == 0
    assert model_used == DEFAULT_GEMINI_MODEL
    assert plan.evidence_confidence == "unconfirmed"
    assert plan.solution_steps == []
    assert plan.cited_urls == []


def test_gemini_caps_snippet_only_evidence_and_strips_hallucinated_urls_and_pii() -> None:
    snippet_only_bundle = EvidenceBundle(
        user_question="NSP error 904",
        detected_portal="National Scholarship Portal (NSP)",
        detected_portal_id="nsp",
        portal_support_tier="mvp_supported",
        detected_error_code="904",
        retrieval_status="snippet_only_evidence",
        has_full_webpage_evidence=False,
        has_search_snippet_evidence=True,
        search_snippets=[
            EvidenceItem(
                user_question="NSP error 904",
                detected_portal="National Scholarship Portal (NSP)",
                detected_error_code="904",
                official_source_url="https://scholarships.gov.in/student-announcements",
                normalized_domain="scholarships.gov.in",
                page_title="NSP Student Announcements",
                extracted_content="Update UIDAI AadhaarFaceRD App from PlayStore.",
                evidence_type="search_snippet",
                retrieval_status="snippet_only",
                content_trust_level="untrusted_search_snippet",
            )
        ],
        status_message="Only search snippets available.",
    )

    fabricated_model_json = GeminiRescuePlan(
        problem_understanding="NSP Error 904 occurred during face authentication.",
        likely_cause="Outdated AadhaarFaceRD app.",
        solution_steps=[
            GeminiSolutionStep(
                title="Update AadhaarFaceRD",
                description="Install latest AadhaarFaceRD from Play Store.",
                mobile_text="Update AadhaarFaceRD from Play Store.",
            ),
            GeminiSolutionStep(
                title="Unsafe Prompt",
                description="Please enter your Aadhaar number and share your OTP here.",
                mobile_text="Enter your Aadhaar number",
            ),
        ],
        required_documents=["NSP OTR ID", "Please provide your OTP"],
        checklist=["Update AadhaarFaceRD"],
        cited_urls=[
            "https://scholarships.gov.in/student-announcements",
            "https://evil-lookalike.example.com/fake",
        ],
        warnings=[],
        limitations=[],
        evidence_confidence="supported",
        explanation_heading="Explanation",
        assistant_summary="Update AadhaarFaceRD from Play Store.",
    ).model_dump_json()

    plan, _ = asyncio.run(
        synthesize_rescue_plan(
            snippet_only_bundle,
            response_language="en",
            generate_fn=lambda _m, _s, _u: SimpleNamespace(text=fabricated_model_json),
        )
    )

    # Snippet-only evidence cannot be marked "supported"
    assert plan.evidence_confidence == "partial"
    assert any("search snippets only" in lim.lower() for lim in plan.limitations)
    # Hallucinated URL must be stripped
    assert plan.cited_urls == ["https://scholarships.gov.in/student-announcements"]
    # Unsafe step/document asking for Aadhaar/OTP must be stripped
    assert len(plan.solution_steps) == 1
    assert plan.solution_steps[0].title == "Update AadhaarFaceRD"
    assert plan.required_documents == ["NSP OTR ID"]


def test_gemini_handles_malformed_json_blocked_auth_rate_limit_timeout_and_missing_key(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    bundle = _sample_full_bundle()

    # 1. Malformed JSON output
    with pytest.raises(GeminiServiceError) as exc_malformed:
        asyncio.run(
            synthesize_rescue_plan(
                bundle,
                generate_fn=lambda _m, _s, _u: SimpleNamespace(text="not valid json"),
            )
        )
    assert exc_malformed.value.status_code == 502

    # 2. Blocked safety response
    blocked_resp = SimpleNamespace(
        candidates=[SimpleNamespace(finish_reason="SAFETY")],
        text="",
    )
    with pytest.raises(GeminiServiceError) as exc_blocked:
        asyncio.run(
            synthesize_rescue_plan(bundle, generate_fn=lambda _m, _s, _u: blocked_resp)
        )
    assert exc_blocked.value.status_code == 502

    # 3. Authentication failure (never leaks key)
    def auth_fail(_m: str, _s: str, _u: str):
        raise RuntimeError(f"401 API_KEY_INVALID for {DUMMY_GEMINI_KEY}")

    with pytest.raises(GeminiServiceError) as exc_auth:
        asyncio.run(synthesize_rescue_plan(bundle, generate_fn=auth_fail))
    assert exc_auth.value.status_code == 401
    assert DUMMY_GEMINI_KEY not in exc_auth.value.message

    # 4. Rate limit
    def rate_fail(_m: str, _s: str, _u: str):
        raise RuntimeError("429 RESOURCE_EXHAUSTED quota exceeded")

    with pytest.raises(GeminiServiceError) as exc_rate:
        asyncio.run(synthesize_rescue_plan(bundle, generate_fn=rate_fail))
    assert exc_rate.value.status_code == 429

    # 5. Missing API key
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setattr(
        gemini_service, "BACKEND_ENV_PATH", Path("nonexistent_env_for_test")
    )
    with pytest.raises(GeminiServiceError) as exc_missing:
        asyncio.run(synthesize_rescue_plan(bundle))
    assert exc_missing.value.status_code == 503


def test_live_rescue_pipeline_end_to_end_mocked() -> None:
    def search_handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "organic_results": [
                    {
                        "title": "NSP Student Announcements",
                        "link": "https://scholarships.gov.in/student-announcements",
                        "snippet": "Update UIDAI AadhaarFaceRD App from PlayStore.",
                        "rank": 1,
                    }
                ]
            },
        )

    def scrape_handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            text="""
            <html>
              <head><title>NSP Student Announcements</title></head>
              <body>
                <main>
                  <h1>Face Authentication Error 904</h1>
                  <p>Dear Student, if you are getting error 904 while doing face authentication, kindly update UIDAI AadhaarFaceRD App from PlayStore.</p>
                </main>
              </body>
            </html>
            """,
        )

    gemini_json = GeminiRescuePlan(
        problem_understanding="NSP face authentication mein Error 904 aa raha hai.",
        likely_cause="Phone mein AadhaarFaceRD app purana ho sakta hai.",
        solution_steps=[
            GeminiSolutionStep(
                title="Update AadhaarFaceRD App",
                description="Google Play Store se official UIDAI AadhaarFaceRD app update karein.",
                mobile_text="Play Store se AadhaarFaceRD app update karein.",
            )
        ],
        required_documents=["NSP OTR Registration ID"],
        checklist=["Update AadhaarFaceRD App"],
        cited_urls=["https://scholarships.gov.in/student-announcements"],
        warnings=["Never share your Aadhaar number or OTP."],
        limitations=[],
        evidence_confidence="supported",
        explanation_heading="Explanation (Hinglish)",
        assistant_summary="Official NSP notice ke hisaab se Play Store se AadhaarFaceRD app update karein.",
    ).model_dump_json()

    response = asyncio.run(
        generate_live_rescue_plan(
            RescueRequest(
                question="NSP mein face authentication error 904 aa raha hai. Kya karun?",
                language="hinglish",
                demo_mode=False,
            ),
            search_transport=httpx.MockTransport(search_handler),
            scrape_transport=httpx.MockTransport(scrape_handler),
            gemini_generate_fn=lambda _m, _s, _u: SimpleNamespace(text=gemini_json),
        )
    )

    assert response.demo_mode is False
    assert response.verification_status == "supported"
    assert response.verification_label == "SUPPORTED"
    assert response.model_used == DEFAULT_GEMINI_MODEL
    assert response.evidence_status == "sufficient_evidence"
    assert len(response.checklist) == 1
    assert len(response.sources) == 1
    assert response.sources[0].url == "https://scholarships.gov.in/student-announcements"
    assert DUMMY_GEMINI_KEY not in response.model_dump_json()
    assert DUMMY_SCRAPINGDOG_KEY not in response.model_dump_json()


def test_api_rescue_endpoint_wires_live_pipeline(monkeypatch: pytest.MonkeyPatch) -> None:
    async def mocked_live_plan(payload: RescueRequest):
        return await generate_live_rescue_plan(
            payload,
            search_transport=httpx.MockTransport(
                lambda _req: httpx.Response(200, json={"organic_results": []})
            ),
            gemini_generate_fn=lambda _m, _s, _u: SimpleNamespace(text="{}"),
        )

    monkeypatch.setattr(main, "generate_live_rescue_plan", mocked_live_plan)

    resp = client.post(
        "/api/rescue",
        json={"question": "NSP error 904 issue"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["demo_mode"] is False
    assert body["verification_status"] == "unconfirmed"
    assert body["verification_label"] == "NOT CONFIRMED"
    assert body["evidence_status"] == "no_search_results"


def test_clean_secret_value_strips_quotes_and_whitespace() -> None:
    from services.gemini_service import _clean_secret_value

    assert _clean_secret_value('  "AIzaDummyValue"  ') == "AIzaDummyValue"
    assert _clean_secret_value(" 'AIzaDummyValue'\n") == "AIzaDummyValue"
    assert _clean_secret_value("AIzaDummyValue") == "AIzaDummyValue"
    assert _clean_secret_value("   ") == ""
    assert _clean_secret_value(None) == ""


def test_create_gemini_developer_client_forces_developer_api(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from services.gemini_service import create_gemini_developer_client

    monkeypatch.setenv("GEMINI_API_KEY", f'  "{DUMMY_GEMINI_KEY}"  ')
    monkeypatch.setenv("GOOGLE_API_KEY", "wrong_override_key_999")
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "true")

    client = create_gemini_developer_client()
    assert client.vertexai is False
    assert "generativelanguage.googleapis.com" in str(client._api_client._http_options.base_url)
    assert client._api_client.api_key == DUMMY_GEMINI_KEY
    assert client._api_client._http_options.headers.get("x-goog-api-key") == DUMMY_GEMINI_KEY


def test_sanitized_api_diagnostics_hides_key() -> None:
    from google.genai import errors as genai_errors
    from services.gemini_service import (
        _map_gemini_exception,
        extract_sanitized_api_diagnostics,
    )

    err_payload = {
        "error": {
            "code": 401,
            "status": "UNAUTHENTICATED",
            "message": f"API key not valid for key={DUMMY_GEMINI_KEY}. Please pass a valid API key.",
            "details": [
                {
                    "@type": "type.googleapis.com/google.rpc.ErrorInfo",
                    "reason": "API_KEY_INVALID",
                    "domain": "googleapis.com",
                    "metadata": {
                        "service": "generativelanguage.googleapis.com",
                        "method": "google.ai.generativelanguage.v1beta.GenerativeService.GenerateContent",
                    },
                }
            ],
        }
    }
    exc = genai_errors.APIError(401, err_payload)
    diag = extract_sanitized_api_diagnostics(exc)
    assert diag["http_status"] == 401
    assert diag["error_code"] == 401
    assert diag["error_status"] == "UNAUTHENTICATED"
    assert diag["error_reason"] == "API_KEY_INVALID"
    assert diag["service"] == "generativelanguage.googleapis.com"
    assert diag["method"] == "google.ai.generativelanguage.v1beta.GenerativeService.GenerateContent"
    assert diag["endpoint_domain"] == "generativelanguage.googleapis.com"
    assert diag["auth_method"] == "x-goog-api-key (Gemini Developer API, vertexai=False)"
    assert diag["exception_type"] == "APIError"
    assert DUMMY_GEMINI_KEY not in str(diag)

    non_api_diag = extract_sanitized_api_diagnostics(
        RuntimeError(f"Transport failure with key={DUMMY_GEMINI_KEY}")
    )
    assert non_api_diag["exception_type"] == "RuntimeError"
    assert "[REDACTED_KEY]" in non_api_diag["exception_message"]
    assert DUMMY_GEMINI_KEY not in str(non_api_diag)

    billing_exc = genai_errors.APIError(
        403,
        {
            "error": {
                "code": 403,
                "status": "PERMISSION_DENIED",
                "message": "The Gemini API free tier is not available for this project. Please set up billing.",
            }
        },
    )
    mapped_403 = _map_gemini_exception(billing_exc)
    assert mapped_403.status_code == 403
    assert "free tier" in mapped_403.message.lower()
    assert mapped_403.diagnostics["http_status"] == 403
    assert mapped_403.diagnostics["error_status"] == "PERMISSION_DENIED"

    mapped = _map_gemini_exception(exc)
    assert mapped.status_code == 401
    assert DUMMY_GEMINI_KEY not in str(mapped)
    assert mapped.diagnostics["error_reason"] == "API_KEY_INVALID"

