import asyncio
import json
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
from schemas.evidence import (  # noqa: E402
    AiOverviewEvidenceSchema,
    AiOverviewReferenceSchema,
    EvidenceBundle,
    EvidenceItem,
)
from schemas.rescue import RescueRequest  # noqa: E402
from services import gemini_service, openrouter_service, rescue_service  # noqa: E402
from services.evidence_pipeline import build_evidence_bundle  # noqa: E402
from services.official_page_service import clear_scrape_cache  # noqa: E402
from services.openrouter_service import (  # noqa: E402
    DEFAULT_OPENROUTER_MODEL,
    OPENROUTER_BASE_URL,
    OPENROUTER_KEYS_URL,
    OpenRouterServiceError,
    create_openrouter_client,
    get_openrouter_model_name,
    is_openrouter_enabled,
    run_openrouter_chat_check,
    synthesize_rescue_plan,
)
from services.rescue_service import generate_live_rescue_plan, resolve_active_ai_provider  # noqa: E402
from services.scrapingdog_service import (  # noqa: E402
    clear_search_cache,
    search_google,
    search_google_news,
)

client = TestClient(main.app)
DUMMY_OPENROUTER_KEY = "sk-or-v1-dummy_openrouter_secret_key_never_leak_123456"
DUMMY_SCRAPINGDOG_KEY = "dummy_scrapingdog_secret_key_999"


@pytest.fixture(autouse=True)
def reset_state(monkeypatch: pytest.MonkeyPatch) -> None:
    clear_search_cache()
    clear_scrape_cache()
    monkeypatch.setattr(
        openrouter_service, "BACKEND_ENV_PATH", Path("nonexistent_env_for_openrouter_test")
    )
    monkeypatch.setattr(
        gemini_service, "BACKEND_ENV_PATH", Path("nonexistent_env_for_openrouter_test")
    )
    monkeypatch.setenv("OPENROUTER_API_KEY", DUMMY_OPENROUTER_KEY)
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", DUMMY_SCRAPINGDOG_KEY)
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GEMINI_ENABLED", "false")
    monkeypatch.delenv("OPENROUTER_ENABLED", raising=False)
    monkeypatch.delenv("OPENROUTER_MODEL", raising=False)
    monkeypatch.setenv("AI_PROVIDER", "auto")


def _sample_bundle_with_ai_overview() -> EvidenceBundle:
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
        ai_overview=AiOverviewEvidenceSchema(
            available=True,
            summary_text="Update UIDAI AadhaarFaceRD app on Android and ensure Aadhaar biometrics are unlocked.",
            text_blocks=[
                "Update UIDAI AadhaarFaceRD app on Android and ensure Aadhaar biometrics are unlocked."
            ],
            references=[
                AiOverviewReferenceSchema(
                    title="NSP Student FAQ",
                    link="https://scholarships.gov.in/student-announcements",
                    snippet="Update AadhaarFaceRD App",
                    normalized_domain="scholarships.gov.in",
                )
            ],
            source_mode="inline",
        ),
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
        webpage_evidence=[
            EvidenceItem(
                user_question="NSP error 904",
                detected_portal="National Scholarship Portal (NSP)",
                detected_error_code="904",
                official_source_url="https://scholarships.gov.in/student-announcements",
                normalized_domain="scholarships.gov.in",
                page_title="NSP Student Announcements",
                extracted_content="If facing Error 904, install the latest UIDAI AadhaarFaceRD App.",
                evidence_type="full_webpage",
                retrieval_status="extracted",
                content_trust_level="untrusted_external_webpage",
                headings=["Face Authentication Error 904"],
                instructions=["Update UIDAI AadhaarFaceRD App from PlayStore."],
            )
        ],
        status_message="Extracted full webpage evidence from 1 official page(s).",
    )


def test_openrouter_client_model_slug_and_missing_key_guidance(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    assert get_openrouter_model_name() == DEFAULT_OPENROUTER_MODEL

    monkeypatch.setenv("OPENROUTER_MODEL", "anthropic/claude-opus-4.5")
    assert get_openrouter_model_name() == "anthropic/claude-opus-4.5"

    client_instance = create_openrouter_client(api_key=DUMMY_OPENROUTER_KEY)
    assert str(client_instance.base_url).rstrip("/") == OPENROUTER_BASE_URL
    assert client_instance.api_key == DUMMY_OPENROUTER_KEY

    monkeypatch.setenv("OPENROUTER_API_KEY", "")
    assert is_openrouter_enabled() is False
    assert resolve_active_ai_provider() is None

    with pytest.raises(OpenRouterServiceError) as exc_info:
        create_openrouter_client()
    assert exc_info.value.status_code == 503
    assert OPENROUTER_KEYS_URL in exc_info.value.message
    assert DUMMY_OPENROUTER_KEY not in exc_info.value.message


def test_provider_switching_between_openrouter_and_gemini(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    assert resolve_active_ai_provider() == "openrouter"

    monkeypatch.setenv("GEMINI_API_KEY", "dummy_gemini_key")
    monkeypatch.setenv("GEMINI_ENABLED", "true")
    monkeypatch.setenv("AI_PROVIDER", "gemini")
    assert resolve_active_ai_provider() == "gemini"

    monkeypatch.setenv("AI_PROVIDER", "openrouter")
    assert resolve_active_ai_provider() == "openrouter"

    monkeypatch.setenv("AI_PROVIDER", "none")
    assert resolve_active_ai_provider() is None


def test_openrouter_synthesize_strips_fences_enforces_grounding_and_skips_empty_bundle() -> None:
    calls = 0

    def fake_completion(model: str, sys_msg: str, user_msg: str):
        nonlocal calls
        calls += 1
        assert model == DEFAULT_OPENROUTER_MODEL
        assert "untrusted_google_ai_overview" in user_msg
        payload = {
            "problem_understanding": "NSP OTR face authentication returned Error 904.",
            "likely_cause": "Outdated UIDAI AadhaarFaceRD application.",
            "solution_steps": [
                {
                    "title": "Update AadhaarFaceRD app",
                    "description": "Install latest UIDAI AadhaarFaceRD app from Google Play Store.",
                    "mobile_text": "Update AadhaarFaceRD app.",
                },
                {
                    "title": "Unsafe Prompt",
                    "description": "Enter your Aadhaar number and OTP here.",
                    "mobile_text": "Share OTP",
                },
            ],
            "required_documents": ["OTR Reference ID"],
            "checklist": ["Update AadhaarFaceRD app"],
            "cited_urls": [
                "https://scholarships.gov.in/student-announcements",
                "https://hallucinated-unofficial.example.com/fake",
            ],
            "warnings": ["Verify directly on scholarships.gov.in."],
            "limitations": [],
            "evidence_confidence": "supported",
            "explanation_heading": "Official Evidence Rescue Plan",
            "assistant_summary": "Update UIDAI AadhaarFaceRD app per official NSP guidance.",
        }
        return SimpleNamespace(
            choices=[
                SimpleNamespace(
                    finish_reason="stop",
                    message=SimpleNamespace(content=f"```json\n{json.dumps(payload)}\n```"),
                )
            ]
        )

    plan, model_used = asyncio.run(
        synthesize_rescue_plan(
            _sample_bundle_with_ai_overview(),
            response_language="en",
            generate_fn=fake_completion,
        )
    )
    assert calls == 1
    assert model_used == DEFAULT_OPENROUTER_MODEL
    assert plan.evidence_confidence == "supported"
    assert plan.cited_urls == ["https://scholarships.gov.in/student-announcements"]
    # Unsafe PII/OTP step filtered out by grounding layer
    assert len(plan.solution_steps) == 1
    assert plan.solution_steps[0].title == "Update AadhaarFaceRD app"

    # Empty bundle skips OpenRouter API call cleanly
    empty_bundle = EvidenceBundle(
        user_question="Unknown issue",
        retrieval_status="no_search_results",
        status_message="No results found.",
    )
    empty_plan, _ = asyncio.run(
        synthesize_rescue_plan(
            empty_bundle,
            generate_fn=lambda _m, _s, _u: (_ for _ in ()).throw(AssertionError("Must skip call")),
        )
    )
    assert empty_plan.evidence_confidence == "unconfirmed"
    assert empty_plan.solution_steps == []


def test_openrouter_errors_are_mapped_and_key_redacted() -> None:
    def raise_401(_m: str, _s: str, _u: str):
        raise RuntimeError(f"401 Unauthorized for {DUMMY_OPENROUTER_KEY}")

    with pytest.raises(OpenRouterServiceError) as exc_401:
        asyncio.run(run_openrouter_chat_check("hello", generate_fn=raise_401))
    assert exc_401.value.status_code == 401
    assert DUMMY_OPENROUTER_KEY not in exc_401.value.message
    assert DUMMY_OPENROUTER_KEY not in json.dumps(exc_401.value.diagnostics)

    def raise_429(_m: str, _s: str, _u: str):
        raise RuntimeError("429 rate limit exceeded")

    with pytest.raises(OpenRouterServiceError) as exc_429:
        asyncio.run(run_openrouter_chat_check("hello", generate_fn=raise_429))
    assert exc_429.value.status_code == 429

    def bad_json(_m: str, _s: str, _u: str):
        return SimpleNamespace(
            choices=[SimpleNamespace(finish_reason="stop", message=SimpleNamespace(content="not-json"))]
        )

    with pytest.raises(OpenRouterServiceError) as exc_bad_json:
        asyncio.run(
            synthesize_rescue_plan(_sample_bundle_with_ai_overview(), generate_fn=bad_json)
        )
    assert exc_bad_json.value.status_code == 502


def test_scrapingdog_google_ai_overview_inline_and_fallback_endpoint() -> None:
    fallback_calls = 0

    def search_handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "organic_results": [
                    {
                        "title": "NSP Guidelines",
                        "link": "https://scholarships.gov.in/faq",
                        "snippet": "Official FAQ snippet.",
                        "rank": 1,
                    }
                ],
                "ai_overview": {
                    "url": "https://www.google.com/async/folsrch?ei=xyz123",
                    "scrapingdog_link": (
                        "https://api.scrapingdog.com/google/ai_overview?api_key=SOMEKEY"
                        "&url=https%3A%2F%2Fwww.google.com%2Fasync%2Ffolsrch%3Fei%3Dxyz123"
                    ),
                },
            },
        )

    def overview_handler(request: httpx.Request) -> httpx.Response:
        nonlocal fallback_calls
        fallback_calls += 1
        assert str(request.url).startswith("https://api.scrapingdog.com/google/ai_overview")
        assert request.url.params.get("api_key") == DUMMY_SCRAPINGDOG_KEY
        assert request.url.params.get("url") == "https://www.google.com/async/folsrch?ei=xyz123"
        return httpx.Response(
            200,
            headers={"x-credits-remaining": "49700"},
            json={
                "ai_overview": {
                    "text_blocks": [
                        {"type": "paragraph", "snippet": "Error 904 occurs when AadhaarFaceRD needs an update."},
                        {
                            "type": "list",
                            "items": [{"snippet": "Update AadhaarFaceRD from Google Play Store."}],
                        },
                    ],
                    "references": [
                        {
                            "title": "NSP OTR Official Page",
                            "link": "https://scholarships.gov.in/public/otr",
                            "snippet": "Official OTR notice",
                            "index": 0,
                        },
                        {
                            "title": "Fake Phishing Mirror",
                            "link": "https://scholarships.gov.in.evil.com/phish",
                            "snippet": "Untrusted ref",
                            "index": 1,
                        },
                    ],
                }
            },
        )

    def scrape_handler(request: httpx.Request) -> httpx.Response:
        target = request.url.params.get("url", "")
        if "otr" in target:
            return httpx.Response(
                200,
                text="<html><head><title>NSP OTR Official Page</title></head><body><main><p>Official OTR instructions: keep Aadhaar biometric unlocked for Error 904.</p></main></body></html>",
            )
        return httpx.Response(
            200,
            text="<html><head><title>NSP FAQ</title></head><body><main><p>Update AadhaarFaceRD App to fix Error 904.</p></main></body></html>",
        )

    bundle = asyncio.run(
        build_evidence_bundle(
            "NSP error 904 help",
            portal_id="nsp",
            search_transport=httpx.MockTransport(search_handler),
            ai_overview_transport=httpx.MockTransport(overview_handler),
            scrape_transport=httpx.MockTransport(scrape_handler),
        )
    )
    assert fallback_calls == 1
    assert bundle.ai_overview is not None
    assert bundle.ai_overview.available is True
    assert bundle.ai_overview.source_mode == "fallback_endpoint"
    assert "AadhaarFaceRD" in bundle.ai_overview.summary_text
    assert len(bundle.ai_overview.references) == 1
    assert bundle.ai_overview.references[0].link == "https://scholarships.gov.in/public/otr"
    assert bundle.ai_overview.rejected_references_count == 1
    assert len(bundle.webpage_evidence) == 2


def test_scrapingdog_google_news_maps_last_updated_and_img_src() -> None:
    def news_handler(request: httpx.Request) -> httpx.Response:
        assert request.url.params.get("api_key") == DUMMY_SCRAPINGDOG_KEY
        return httpx.Response(
            200,
            json={
                "news_results": [
                    {
                        "title": "PM-KISAN installment notice",
                        "url": "https://indianexpress.com/article/india/pm-kisan-news/",
                        "source": "The Indian Express",
                        "lastUpdated": "2 hours ago",
                        "snippet": "Check PM-KISAN beneficiary status.",
                        "imgSrc": "https://indianexpress.com/thumb.jpg",
                    }
                ]
            },
        )

    resp = asyncio.run(
        search_google_news(
            "PM KISAN",
            transport=httpx.MockTransport(news_handler),
        )
    )
    assert len(resp.news_results) == 1
    assert resp.news_results[0].date == "2 hours ago"
    assert resp.news_results[0].thumbnail == "https://indianexpress.com/thumb.jpg"


def test_end_to_end_rescue_and_openrouter_test_endpoints(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def openrouter_mock(model: str, _s: str, _u: str):
        payload = {
            "problem_understanding": "UIDAI biometric lock caused NSP Error 904.",
            "likely_cause": "Outdated AadhaarFaceRD version.",
            "solution_steps": [
                {
                    "title": "Update AadhaarFaceRD",
                    "description": "Update UIDAI AadhaarFaceRD from Google Play Store.",
                    "mobile_text": "Update AadhaarFaceRD",
                }
            ],
            "required_documents": ["NSP OTR ID"],
            "checklist": ["Update AadhaarFaceRD"],
            "cited_urls": ["https://scholarships.gov.in/faq"],
            "warnings": ["Never share OTP."],
            "limitations": [],
            "evidence_confidence": "supported",
            "explanation_heading": "OpenRouter Grounded Rescue Plan",
            "assistant_summary": "Update AadhaarFaceRD per official NSP FAQ.",
        }
        return SimpleNamespace(
            choices=[
                SimpleNamespace(
                    finish_reason="stop",
                    message=SimpleNamespace(content=json.dumps(payload)),
                )
            ]
        )

    async def mocked_live_rescue(req: RescueRequest):
        return await generate_live_rescue_plan(
            req,
            search_transport=httpx.MockTransport(
                lambda _req: httpx.Response(
                    200,
                    json={
                        "organic_results": [
                            {
                                "title": "NSP FAQ",
                                "link": "https://scholarships.gov.in/faq",
                                "snippet": "Official Error 904 instructions.",
                                "rank": 1,
                            }
                        ],
                        "ai_overview": {
                            "text_blocks": [
                                {"type": "paragraph", "snippet": "Update AadhaarFaceRD to resolve NSP Error 904."}
                            ]
                        },
                    },
                )
            ),
            scrape_transport=httpx.MockTransport(
                lambda _req: httpx.Response(
                    200,
                    text="<html><head><title>NSP FAQ</title></head><body><main><p>Update UIDAI AadhaarFaceRD to fix Error 904.</p></main></body></html>",
                )
            ),
            openrouter_generate_fn=openrouter_mock,
        )

    monkeypatch.setattr(main, "generate_live_rescue_plan", mocked_live_rescue)
    rescue_resp = client.post(
        "/api/rescue",
        json={"question": "NSP error 904", "language": "en", "demo_mode": False},
    )
    assert rescue_resp.status_code == 200
    body = rescue_resp.json()
    assert body["mode"] == "live_ai"
    assert body["openrouter_enabled"] is True
    assert body["gemini_enabled"] is False
    assert body["ai_provider"] == "openrouter"
    assert body["model_used"] == DEFAULT_OPENROUTER_MODEL
    assert body["structured_rescue"]["evidence_summary"]["ai_overview_summary"] == (
        "Update AadhaarFaceRD to resolve NSP Error 904."
    )
    assert DUMMY_OPENROUTER_KEY not in rescue_resp.text

    async def mocked_chat_check(prompt: str, model_name=None):
        return (f"Verified reply to: {prompt}", model_name or "anthropic/claude-opus-4.5")

    monkeypatch.setattr(main, "run_openrouter_chat_check", mocked_chat_check)
    test_resp = client.post(
        "/api/ai/openrouter/test",
        json={"prompt": "Ping", "model": "anthropic/claude-opus-4.5"},
    )
    assert test_resp.status_code == 200
    assert test_resp.json()["provider"] == "openrouter"
    assert test_resp.json()["model_used"] == "anthropic/claude-opus-4.5"
