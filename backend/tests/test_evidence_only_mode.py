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
from schemas.rescue import RescueRequest  # noqa: E402
from services import gemini_service, openrouter_service, rescue_service  # noqa: E402
from services.gemini_service import is_gemini_enabled  # noqa: E402
from services.official_page_service import clear_scrape_cache  # noqa: E402
from services.rescue_service import generate_live_rescue_plan  # noqa: E402
from services.scrapingdog_service import clear_search_cache  # noqa: E402

client = TestClient(main.app)
DUMMY_SCRAPINGDOG_KEY = "dummy_scrapingdog_key_evidence_only_888"


@pytest.fixture(autouse=True)
def reset_env_and_caches(monkeypatch: pytest.MonkeyPatch) -> None:
    clear_search_cache()
    clear_scrape_cache()
    monkeypatch.setattr(
        gemini_service, "BACKEND_ENV_PATH", Path("nonexistent_env_for_evidence_only_test")
    )
    monkeypatch.setattr(
        openrouter_service, "BACKEND_ENV_PATH", Path("nonexistent_env_for_evidence_only_test")
    )
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", DUMMY_SCRAPINGDOG_KEY)
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GEMINI_ENABLED", "false")
    monkeypatch.setenv("OPENROUTER_API_KEY", "")
    monkeypatch.setenv("OPENROUTER_ENABLED", "false")
    monkeypatch.setenv("AI_PROVIDER", "auto")


def test_is_gemini_enabled_respects_empty_key_and_flag(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # 1. Empty key always keeps Gemini disabled, even if GEMINI_ENABLED=true
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GEMINI_ENABLED", "true")
    assert is_gemini_enabled() is False

    # 2. Explicit GEMINI_ENABLED=false disables Gemini even if a key exists
    monkeypatch.setenv("GEMINI_API_KEY", "dummy_key_for_flag_test")
    monkeypatch.setenv("GEMINI_ENABLED", "false")
    assert is_gemini_enabled() is False

    # 3. Non-empty key + GEMINI_ENABLED=true (or unset) enables Gemini
    monkeypatch.setenv("GEMINI_ENABLED", "true")
    assert is_gemini_enabled() is True
    monkeypatch.delenv("GEMINI_ENABLED", raising=False)
    assert is_gemini_enabled() is True


def test_evidence_only_mode_returns_bundle_and_never_calls_gemini(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    gemini_calls = 0

    async def fail_if_gemini_called(*_args, **_kwargs):
        nonlocal gemini_calls
        gemini_calls += 1
        raise AssertionError("Gemini synthesis must not be called in evidence-only mode.")

    monkeypatch.setattr(rescue_service, "synthesize_rescue_plan", fail_if_gemini_called)

    def search_handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "organic_results": [
                    {
                        "title": "NSP Student Announcements",
                        "link": "https://scholarships.gov.in/student-announcements",
                        "snippet": "Update UIDAI AadhaarFaceRD App from PlayStore for Error 904.",
                        "rank": 1,
                    },
                    {
                        "title": "Fake Lookalike Blog",
                        "link": "https://scholarships-help.example.com/error-904",
                        "snippet": "Unverified third-party guide.",
                        "rank": 2,
                    },
                ]
            },
        )

    def scrape_handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            text="""
            <html>
              <head>
                <title>NSP Student Announcements</title>
                <meta property="article:published_time" content="2026-10-26T10:00:00Z" />
              </head>
              <body>
                <main>
                  <h1>Face Authentication Error 904</h1>
                  <p>If you face Error 904 while authenticating on NSP OTR, install the latest UIDAI AadhaarFaceRD app.</p>
                </main>
              </body>
            </html>
            """,
        )

    response = asyncio.run(
        generate_live_rescue_plan(
            RescueRequest(
                question="NSP mein face authentication error 904 aa raha hai. Kya karun?",
                language="hinglish",
                demo_mode=False,
            ),
            search_transport=httpx.MockTransport(search_handler),
            scrape_transport=httpx.MockTransport(scrape_handler),
            gemini_generate_fn=lambda _m, _s, _u: SimpleNamespace(text="{}"),
        )
    )

    assert gemini_calls == 0
    assert response.mode == "live_evidence_only"
    assert response.demo_mode is False
    assert response.gemini_enabled is False
    assert response.evidence_only is True
    assert response.model_used is None
    assert response.likely_cause is None
    assert response.checklist == []
    assert response.demo_notice == "LIVE EVIDENCE-ONLY MODE — AI DISABLED"
    assert response.verification_status == "supported"
    assert response.verification_label == "OFFICIAL EVIDENCE"
    assert response.detected_portal == "National Scholarship Portal (NSP)"
    assert response.detected_error_code == "904"
    assert response.evidence_status == "sufficient_evidence"
    assert "disabled" in (response.ai_status_notice or "").lower()

    assert response.evidence_bundle is not None
    assert response.evidence_bundle.rejected_unapproved_urls_count == 1
    assert len(response.evidence_bundle.webpage_evidence) == 1
    assert len(response.evidence_bundle.search_snippets) == 1
    assert response.evidence_bundle.webpage_evidence[0].evidence_type == "full_webpage"
    assert response.evidence_bundle.search_snippets[0].evidence_type == "search_snippet"

    assert len(response.sources) == 1
    src = response.sources[0]
    assert src.url == "https://scholarships.gov.in/student-announcements"
    assert src.extraction_status == "extracted"
    assert src.evidence_type == "full_webpage"
    assert "Update UIDAI AadhaarFaceRD" in (src.snippet or "")
    assert "latest UIDAI AadhaarFaceRD app" in (src.extracted_content or "")
    assert src.publication_date == "2026-10-26T10:00:00Z"
    assert DUMMY_SCRAPINGDOG_KEY not in response.model_dump_json()


def test_evidence_only_mode_handles_blocked_pages_and_no_results(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def blocked_fail(*_args, **_kwargs):
        raise AssertionError("Gemini must not be invoked.")

    monkeypatch.setattr(rescue_service, "synthesize_rescue_plan", blocked_fail)

    # Case A: Blocked webpage -> snippet_only_evidence
    partial_resp = asyncio.run(
        generate_live_rescue_plan(
            RescueRequest(question="NSP error 904 help", language="en", demo_mode=False),
            search_transport=httpx.MockTransport(
                lambda _req: httpx.Response(
                    200,
                    json={
                        "organic_results": [
                            {
                                "title": "NSP Notice",
                                "link": "https://scholarships.gov.in/notice",
                                "snippet": "Face auth snippet only text.",
                                "rank": 1,
                            }
                        ]
                    },
                )
            ),
            scrape_transport=httpx.MockTransport(
                lambda _req: httpx.Response(
                    200,
                    text="<html><body><h1>Access Denied</h1><p>Verify you are human</p></body></html>",
                )
            ),
        )
    )
    assert partial_resp.verification_status == "partial"
    assert partial_resp.verification_label == "SNIPPETS ONLY"
    assert partial_resp.checklist == []
    assert partial_resp.evidence_status == "snippet_only_evidence"
    assert len(partial_resp.sources) == 1
    assert partial_resp.sources[0].extraction_status == "blocked"
    assert partial_resp.sources[0].extracted_content is None
    assert partial_resp.sources[0].snippet == "Face auth snippet only text."
    assert partial_resp.sources[0].failure_reason

    clear_search_cache()
    clear_scrape_cache()

    # Case B: Unapproved domains only -> insufficient_evidence
    empty_resp = asyncio.run(
        generate_live_rescue_plan(
            RescueRequest(question="NSP error 904 check", language="en", demo_mode=False),
            search_transport=httpx.MockTransport(
                lambda _req: httpx.Response(
                    200,
                    json={
                        "organic_results": [
                            {
                                "title": "Unofficial Site",
                                "link": "https://unofficial-blog.example.com/nsp",
                                "snippet": "Blog snippet",
                                "rank": 1,
                            }
                        ]
                    },
                )
            ),
        )
    )
    assert empty_resp.verification_status == "unconfirmed"
    assert empty_resp.verification_label == "INSUFFICIENT EVIDENCE"
    assert empty_resp.checklist == []
    assert empty_resp.evidence_status == "insufficient_evidence"
    assert empty_resp.evidence_bundle is not None
    assert empty_resp.evidence_bundle.rejected_unapproved_urls_count == 1
    assert "insufficient or unavailable" in empty_resp.warning_text.lower()


def test_api_rescue_distinguishes_live_evidence_only_and_demo_mode(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def mocked_live_evidence_plan(payload: RescueRequest):
        return await generate_live_rescue_plan(
            payload,
            search_transport=httpx.MockTransport(
                lambda _req: httpx.Response(
                    200,
                    json={
                        "organic_results": [
                            {
                                "title": "NSP FAQ",
                                "link": "https://scholarships.gov.in/faq",
                                "snippet": "Official FAQ snippet.",
                                "rank": 1,
                            }
                        ]
                    },
                )
            ),
            scrape_transport=httpx.MockTransport(
                lambda _req: httpx.Response(
                    200,
                    text="<html><head><title>NSP FAQ</title></head><body><main><p>Official guidance text for AadhaarFaceRD Error 904 verification.</p></main></body></html>",
                )
            ),
        )

    monkeypatch.setattr(main, "generate_live_rescue_plan", mocked_live_evidence_plan)

    live_resp = client.post(
        "/api/rescue",
        json={"question": "NSP error 904", "language": "en", "demo_mode": False},
    )
    assert live_resp.status_code == 200
    live_body = live_resp.json()
    assert live_body["mode"] == "live_evidence_only"
    assert live_body["demo_mode"] is False
    assert live_body["evidence_only"] is True
    assert live_body["gemini_enabled"] is False
    assert live_body["checklist"] == []
    assert live_body["evidence_bundle"]["retrieval_status"] == "sufficient_evidence"

    demo_resp = client.post(
        "/api/rescue",
        json={
            "question": "NSP mein face authentication error 904 aa raha hai. Kya karun?",
            "language": "hinglish",
            "demo_mode": True,
        },
    )
    assert demo_resp.status_code == 200
    demo_body = demo_resp.json()
    assert demo_body["mode"] == "demo"
    assert demo_body["demo_mode"] is True
    assert demo_body["evidence_only"] is False
    assert demo_body["demo_notice"] == "DEMO MODE — NOT LIVE"
    assert len(demo_body["checklist"]) == 3
