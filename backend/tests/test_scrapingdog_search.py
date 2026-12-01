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
from schemas.scrapingdog import DEFAULT_SCRAPINGDOG_TEST_QUERY  # noqa: E402
from services import scrapingdog_service  # noqa: E402
from services.scrapingdog_service import (  # noqa: E402
    ScrapingdogServiceError,
    clear_search_cache,
    search_google,
)

client = TestClient(main.app)
DUMMY_SECRET_KEY = "dummy_secret_key_never_leak_987654"


@pytest.fixture(autouse=True)
def reset_cache_and_env(monkeypatch: pytest.MonkeyPatch) -> None:
    clear_search_cache()
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", DUMMY_SECRET_KEY)


def test_search_google_sends_exact_params_validates_urls_and_caches() -> None:
    call_count = 0
    captured_params: dict[str, str] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal call_count, captured_params
        call_count += 1
        assert str(request.url).startswith("https://api.scrapingdog.com/google/")
        captured_params = dict(request.url.params)
        return httpx.Response(
            200,
            headers={"x-credits-remaining": "49999"},
            json={
                "organic_results": [
                    {
                        "title": "NSP OTR Face Authentication FAQ",
                        "link": "https://scholarships.gov.in/public/FAQ/OTR_FAQ.pdf",
                        "snippet": "Update AadhaarFaceRD app for Error 904.",
                        "source": "scholarships.gov.in",
                        "rank": 1,
                    },
                    {
                        "title": "Lookalike Phishing Site",
                        "link": "https://scholarships.gov.in.evil.com/error-904",
                        "snippet": "Suspicious mirror",
                        "source": "evil.com",
                        "rank": 2,
                    },
                    {
                        "title": "Insecure HTTP Link",
                        "link": "http://scholarships.gov.in/old",
                        "snippet": "Non-HTTPS link",
                        "rank": 3,
                    },
                    {
                        "title": "Random Blog",
                        "link": "https://exampleblog.in/nsp-904",
                        "snippet": "Unofficial blog",
                        "rank": 4,
                    },
                ]
            },
        )

    transport = httpx.MockTransport(handler)

    first = asyncio.run(
        search_google(
            DEFAULT_SCRAPINGDOG_TEST_QUERY,
            portal_id="nsp",
            transport=transport,
        )
    )
    second = asyncio.run(
        search_google(
            DEFAULT_SCRAPINGDOG_TEST_QUERY,
            portal_id="nsp",
            transport=transport,
        )
    )

    assert captured_params == {
        "api_key": DUMMY_SECRET_KEY,
        "query": DEFAULT_SCRAPINGDOG_TEST_QUERY,
        "country": "in",
        "domain": "google.co.in",
        "language": "en",
        "page": "0",
        "advance_search": "false",
        "deep_scrape": "false",
    }
    assert call_count == 1
    assert first.cached is False
    assert second.cached is True
    assert first.http_status == 200
    assert first.total_organic_count == 4
    assert first.validated_count == 1
    assert first.rejected_count == 3
    assert first.credit_info == {"x-credits-remaining": "49999"}
    assert len(first.results) == 1
    assert first.results[0].matched_portal_id == "nsp"
    assert first.results[0].rank == 1
    assert DUMMY_SECRET_KEY not in first.model_dump_json()


def test_search_google_missing_api_key_raises_503(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", "")
    monkeypatch.setattr(
        scrapingdog_service,
        "BACKEND_ENV_PATH",
        Path("nonexistent_test_env_file"),
    )

    with pytest.raises(ScrapingdogServiceError) as exc_info:
        asyncio.run(search_google(DEFAULT_SCRAPINGDOG_TEST_QUERY))

    assert exc_info.value.status_code == 503
    assert DUMMY_SECRET_KEY not in exc_info.value.message


@pytest.mark.parametrize(
    ("status_code", "expected_status", "expected_phrase"),
    [
        (401, 401, "invalid or missing api key"),
        (403, 403, "account or plan restriction"),
        (429, 429, "rate limit or credit restriction"),
        (402, 429, "rate limit or credit restriction"),
        (500, 502, "upstream service error"),
        (400, 502, "request failed"),
    ],
)
def test_search_google_upstream_http_errors_do_not_leak_key(
    status_code: int,
    expected_status: int,
    expected_phrase: str,
) -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            status_code,
            json={
                "message": (
                    f"Upstream error for api_key={DUMMY_SECRET_KEY} using {DUMMY_SECRET_KEY}"
                )
            },
        )

    transport = httpx.MockTransport(handler)
    with pytest.raises(ScrapingdogServiceError) as exc_info:
        asyncio.run(
            search_google(DEFAULT_SCRAPINGDOG_TEST_QUERY, transport=transport)
        )

    assert exc_info.value.status_code == expected_status
    assert expected_phrase in exc_info.value.message.lower()
    assert DUMMY_SECRET_KEY not in exc_info.value.message
    assert "api_key=[REDACTED_KEY]" in exc_info.value.message or "api_key=" not in exc_info.value.message


def test_get_api_key_strips_quotes_and_whitespace(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", f'  "{DUMMY_SECRET_KEY}"  ')
    assert scrapingdog_service._get_api_key() == DUMMY_SECRET_KEY


def test_api_rescue_preserves_scrapingdog_401_and_403_status_codes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from services import evidence_pipeline, rescue_service

    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GEMINI_ENABLED", "false")
    monkeypatch.setenv("OPENROUTER_API_KEY", "")
    monkeypatch.setenv("OPENROUTER_ENABLED", "false")

    async def mocked_search_403(query: str, **kwargs):
        return await search_google(
            query,
            portal_id=kwargs.get("portal_id"),
            transport=httpx.MockTransport(
                lambda _req: httpx.Response(403, json={"message": "Plan upgrade required"})
            ),
        )

    monkeypatch.setattr(evidence_pipeline, "search_google", mocked_search_403)
    resp = client.post(
        "/api/rescue",
        json={"question": "NSP error 904 help", "demo_mode": False},
    )
    assert resp.status_code == 403
    assert "account or plan restriction" in resp.json()["detail"].lower()
    assert DUMMY_SECRET_KEY not in resp.text
    assert rescue_service.is_gemini_enabled() is False


def test_search_google_handles_timeout_network_and_malformed_json() -> None:
    def timeout_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timeout", request=request)

    with pytest.raises(ScrapingdogServiceError) as exc_timeout:
        asyncio.run(
            search_google(
                DEFAULT_SCRAPINGDOG_TEST_QUERY,
                transport=httpx.MockTransport(timeout_handler),
            )
        )
    assert exc_timeout.value.status_code == 504
    assert DUMMY_SECRET_KEY not in exc_timeout.value.message

    def connect_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connect failed", request=request)

    with pytest.raises(ScrapingdogServiceError) as exc_conn:
        asyncio.run(
            search_google(
                DEFAULT_SCRAPINGDOG_TEST_QUERY,
                transport=httpx.MockTransport(connect_handler),
            )
        )
    assert exc_conn.value.status_code == 502
    assert DUMMY_SECRET_KEY not in exc_conn.value.message

    def bad_json_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text="<html>not json</html>")

    with pytest.raises(ScrapingdogServiceError) as exc_bad_json:
        asyncio.run(
            search_google(
                DEFAULT_SCRAPINGDOG_TEST_QUERY,
                transport=httpx.MockTransport(bad_json_handler),
            )
        )
    assert exc_bad_json.value.status_code == 502

    def bad_shape_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"organic_results": "invalid-string"})

    with pytest.raises(ScrapingdogServiceError) as exc_bad_shape:
        asyncio.run(
            search_google(
                DEFAULT_SCRAPINGDOG_TEST_QUERY,
                transport=httpx.MockTransport(bad_shape_handler),
            )
        )
    assert exc_bad_shape.value.status_code == 502


def test_api_search_test_endpoint_validation_and_mocked_response(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    empty_resp = client.post("/api/search/test", json={"query": "   "})
    assert empty_resp.status_code == 422

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "organic_results": [
                    {
                        "title": "NSP Guidelines",
                        "link": "https://scholarships.gov.in/",
                        "snippet": "Official portal",
                        "rank": 1,
                    }
                ]
            },
        )

    transport = httpx.MockTransport(handler)

    async def mocked_search_google(**kwargs):
        return await search_google(**kwargs, transport=transport)

    monkeypatch.setattr(main, "search_google", mocked_search_google)

    resp = client.post("/api/search/test", json={})
    assert resp.status_code == 200
    body = resp.json()
    assert body["query"] == DEFAULT_SCRAPINGDOG_TEST_QUERY
    assert body["validated_count"] == 1
    assert DUMMY_SECRET_KEY not in resp.text
