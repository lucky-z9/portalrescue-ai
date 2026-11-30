import asyncio
import sys
from pathlib import Path

from fastapi.testclient import TestClient
import httpx
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
from services.evidence_pipeline import build_evidence_bundle  # noqa: E402
from services.official_page_service import clear_scrape_cache  # noqa: E402
from services.scrapingdog_service import clear_search_cache  # noqa: E402

client = TestClient(main.app)
DUMMY_KEY = "dummy_pipeline_secret_key_555"


@pytest.fixture(autouse=True)
def reset_caches_and_env(monkeypatch: pytest.MonkeyPatch) -> None:
    clear_search_cache()
    clear_scrape_cache()
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", DUMMY_KEY)


def test_evidence_pipeline_separates_snippets_and_full_webpage_evidence() -> None:
    def search_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "organic_results": [
                    {
                        "title": "NSP : Student Announcements",
                        "link": "https://scholarships.gov.in/student-announcements",
                        "snippet": "Update UIDAI AadhaarFaceRD app for Error 904.",
                        "rank": 1,
                    },
                    {
                        "title": "Fake Phishing Mirror",
                        "link": "https://scholarships.gov.in.evil.com/error-904",
                        "snippet": "Unofficial phishing mirror snippet",
                        "rank": 2,
                    },
                ]
            },
        )

    def scrape_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            headers={"Last-Modified": "Mon, 26 Oct 2026 10:00:00 GMT"},
            text="""
            <html>
              <head><title>NSP Student Announcements</title></head>
              <body>
                <nav><a href="/">Navigation Menu</a></nav>
                <main>
                  <h1>Face Authentication Error 904</h1>
                  <p>If you are getting error 904 while doing face authentication, update UIDAI AadhaarFaceRD App from PlayStore.</p>
                  <ol>
                    <li>Update AadhaarFaceRD from Google Play Store.</li>
                    <li>Unlock biometrics on myAadhaar before retrying.</li>
                  </ol>
                </main>
              </body>
            </html>
            """,
        )

    bundle = asyncio.run(
        build_evidence_bundle(
            "NSP mein face authentication error 904 aa raha hai. Kya karun?",
            search_transport=httpx.MockTransport(search_handler),
            scrape_transport=httpx.MockTransport(scrape_handler),
        )
    )

    assert bundle.detected_portal == "National Scholarship Portal (NSP)"
    assert bundle.detected_portal_id == "nsp"
    assert bundle.portal_support_tier == "mvp_supported"
    assert bundle.detected_error_code == "904"
    assert bundle.retrieval_status == "sufficient_evidence"
    assert bundle.has_full_webpage_evidence is True
    assert bundle.has_search_snippet_evidence is True
    assert bundle.rejected_unapproved_urls_count == 1
    assert "untrusted external data" in bundle.untrusted_data_notice.lower()

    # Search snippets must stay strictly separated from full webpage evidence
    assert len(bundle.search_snippets) == 1
    snippet_item = bundle.search_snippets[0]
    assert snippet_item.evidence_type == "search_snippet"
    assert snippet_item.retrieval_status == "snippet_only"
    assert snippet_item.content_trust_level == "untrusted_search_snippet"
    assert snippet_item.publication_date is None

    assert len(bundle.webpage_evidence) == 1
    page_item = bundle.webpage_evidence[0]
    assert page_item.evidence_type == "full_webpage"
    assert page_item.retrieval_status == "extracted"
    assert page_item.content_trust_level == "untrusted_external_webpage"
    assert page_item.official_source_url == "https://scholarships.gov.in/student-announcements"
    assert page_item.page_title == "NSP Student Announcements"
    assert page_item.publication_date == "Mon, 26 Oct 2026 10:00:00 GMT"
    assert len(page_item.instructions) == 2
    assert DUMMY_KEY not in bundle.model_dump_json()


def test_evidence_pipeline_handles_blocked_and_timed_out_pages_with_snippet_fallback() -> None:
    def search_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "organic_results": [
                    {
                        "title": "NSP Notice 1",
                        "link": "https://scholarships.gov.in/notice-1",
                        "snippet": "Snippet evidence for Notice 1.",
                        "rank": 1,
                    },
                    {
                        "title": "NSP Notice 2",
                        "link": "https://scholarships.gov.in/notice-2",
                        "snippet": "Snippet evidence for Notice 2.",
                        "rank": 2,
                    },
                ]
            },
        )

    def scrape_handler(request: httpx.Request) -> httpx.Response:
        target = request.url.params.get("url", "")
        if "notice-1" in target:
            return httpx.Response(
                200,
                text="<html><body><h1>Access Denied</h1><p>Verify you are human</p></body></html>",
            )
        raise httpx.ReadTimeout("timeout", request=request)

    bundle = asyncio.run(
        build_evidence_bundle(
            "NSP error 904 issue",
            max_pages=2,
            search_transport=httpx.MockTransport(search_handler),
            scrape_transport=httpx.MockTransport(scrape_handler),
        )
    )

    assert bundle.retrieval_status == "snippet_only_evidence"
    assert bundle.has_full_webpage_evidence is False
    assert bundle.has_search_snippet_evidence is True
    assert len(bundle.webpage_evidence) == 0
    assert len(bundle.search_snippets) == 2
    assert all(s.evidence_type == "search_snippet" for s in bundle.search_snippets)
    assert len(bundle.failed_extractions) == 2
    statuses = {f.official_source_url: f.retrieval_status for f in bundle.failed_extractions}
    assert statuses["https://scholarships.gov.in/notice-1"] == "blocked"
    assert statuses["https://scholarships.gov.in/notice-2"] == "timed_out"


def test_evidence_pipeline_handles_no_results_unapproved_only_and_search_failure() -> None:
    # 1. Zero organic results
    empty_search = httpx.MockTransport(
        lambda _req: httpx.Response(200, json={"organic_results": []})
    )
    bundle_empty = asyncio.run(
        build_evidence_bundle("NSP unknown error 99999", search_transport=empty_search)
    )
    assert bundle_empty.retrieval_status == "no_search_results"
    assert bundle_empty.has_full_webpage_evidence is False

    clear_search_cache()

    # 2. Only unapproved/lookalike domains
    unapproved_search = httpx.MockTransport(
        lambda _req: httpx.Response(
            200,
            json={
                "organic_results": [
                    {
                        "title": "Random Blog",
                        "link": "https://unofficial-blog.example/nsp",
                        "snippet": "Blog snippet",
                    }
                ]
            },
        )
    )
    bundle_unapproved = asyncio.run(
        build_evidence_bundle("NSP error 904", search_transport=unapproved_search)
    )
    assert bundle_unapproved.retrieval_status == "insufficient_evidence"
    assert bundle_unapproved.rejected_unapproved_urls_count == 1
    assert bundle_unapproved.search_snippets == []

    clear_search_cache()

    # 3. Search API error (rate limit) without leaking API key
    failed_search = httpx.MockTransport(
        lambda _req: httpx.Response(429, json={"message": "Rate limit exceeded"})
    )
    bundle_failed = asyncio.run(
        build_evidence_bundle("NSP error 904", search_transport=failed_search)
    )
    assert bundle_failed.retrieval_status == "search_failed"
    assert DUMMY_KEY not in bundle_failed.model_dump_json()


def test_evidence_pipeline_redacts_sensitive_pii_and_exposes_test_endpoint(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    search_transport = httpx.MockTransport(
        lambda _req: httpx.Response(200, json={"organic_results": []})
    )

    bundle = asyncio.run(
        build_evidence_bundle(
            "NSP error 904 for Aadhaar 1234 5678 9012 and OTP is 654321",
            search_transport=search_transport,
        )
    )
    assert "1234 5678 9012" not in bundle.user_question
    assert "654321" not in bundle.user_question
    assert "[REDACTED_AADHAAR]" in bundle.user_question
    assert len(bundle.privacy_warnings) == 1

    # Endpoint validation & mocked invocation
    empty_resp = client.post("/api/evidence/test", json={"question": "  "})
    assert empty_resp.status_code == 422

    async def mocked_build_evidence(question: str, **kwargs):
        return await build_evidence_bundle(
            question,
            **kwargs,
            search_transport=httpx.MockTransport(
                lambda _req: httpx.Response(200, json={"organic_results": []})
            ),
        )

    monkeypatch.setattr(main, "build_evidence_bundle", mocked_build_evidence)
    ok_resp = client.post(
        "/api/evidence/test",
        json={"question": "NSP error 904"},
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["retrieval_status"] == "no_search_results"
    assert DUMMY_KEY not in ok_resp.text
