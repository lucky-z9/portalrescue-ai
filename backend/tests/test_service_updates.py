import asyncio
import json
import sys
from pathlib import Path

from fastapi.testclient import TestClient
import httpx
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
from services import scrapingdog_service, service_updates_service  # noqa: E402
from services.scrapingdog_service import (  # noqa: E402
    ScrapingdogServiceError,
    clear_search_cache,
    search_google_news,
)
from services.service_updates_service import (  # noqa: E402
    classify_source_type,
    clear_service_updates_cache,
    extract_explicit_event_date,
    get_live_service_updates,
    map_item_category,
    map_item_portal,
    parse_publication_date_ist,
)

client = TestClient(main.app)
DUMMY_SECRET_KEY = "dummy_scrapingdog_news_secret_654321"


@pytest.fixture(autouse=True)
def reset_caches_and_env(monkeypatch: pytest.MonkeyPatch) -> None:
    clear_search_cache()
    clear_service_updates_cache()
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", DUMMY_SECRET_KEY)


def test_google_news_success_normalizes_source_authors_thumbnail_and_caches() -> None:
    call_count = 0
    captured_params: dict[str, str] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal call_count, captured_params
        call_count += 1
        assert str(request.url).startswith(scrapingdog_service.SCRAPINGDOG_GOOGLE_NEWS_ENDPOINT)
        captured_params = dict(request.url.params)
        return httpx.Response(
            200,
            headers={"x-credits-remaining": "49850"},
            json={
                "news_results": [
                    {
                        "title": "PM-KISAN 19th installment update released",
                        "link": "https://www.thehindu.com/news/national/pm-kisan-update/article12345.ece",
                        "source": {"name": "The Hindu"},
                        "authors": ["Special Correspondent"],
                        "iso_date": "2025-02-20T06:30:00Z",
                        "snippet": "Farmers asked to complete e-KYC on pmkisan.gov.in.",
                        "thumbnail": "https://www.thehindu.com/img/sample.jpg",
                        "position": "1",
                    },
                    {
                        "title": "NSP portal scheduled maintenance notice",
                        "link": "https://scholarships.gov.in/public/notice-maintenance",
                        "source": "scholarships.gov.in",
                        "authors": "NSP Desk",
                        "date": "2025-02-19",
                        "snippet": "Portal maintenance on 22 Feb 2025 from 00:00 IST.",
                        "rank": 2,
                    },
                ]
            },
        )

    transport = httpx.MockTransport(handler)
    first = asyncio.run(
        search_google_news(
            "PM-KISAN NSP update India",
            country="in",
            language="hi",
            transport=transport,
        )
    )
    second = asyncio.run(
        search_google_news(
            "PM-KISAN NSP update India",
            country="in",
            language="hi",
            transport=transport,
        )
    )

    assert call_count == 1
    assert captured_params == {
        "api_key": DUMMY_SECRET_KEY,
        "query": "PM-KISAN NSP update India",
        "country": "in",
        "language": "hi",
    }
    assert first.cached is False
    assert second.cached is True
    assert first.total_count == 2
    assert len(first.news_results) == 2
    assert first.news_results[0].source == "The Hindu"
    assert first.news_results[0].authors == ["Special Correspondent"]
    assert first.news_results[0].thumbnail == "https://www.thehindu.com/img/sample.jpg"
    assert first.news_results[0].rank == 1
    assert first.news_results[1].source == "scholarships.gov.in"
    assert first.news_results[1].authors == ["NSP Desk"]
    assert first.credit_info == {"x-credits-remaining": "49850"}


def test_google_news_empty_results() -> None:
    transport = httpx.MockTransport(
        lambda _req: httpx.Response(200, json={"news_results": []})
    )
    resp = asyncio.run(search_google_news("nonexistent update", transport=transport))
    assert resp.total_count == 0
    assert resp.news_results == []
    assert resp.rejected_count == 0


@pytest.mark.parametrize(
    "response_factory",
    [
        lambda _req: httpx.Response(200, text="<html>not json</html>"),
        lambda _req: httpx.Response(200, json=["unexpected", "list"]),
        lambda _req: httpx.Response(200, json={"news_results": "not-a-list"}),
    ],
)
def test_google_news_invalid_response_format_raises_502(response_factory) -> None:
    transport = httpx.MockTransport(response_factory)
    with pytest.raises(ScrapingdogServiceError) as exc_info:
        asyncio.run(search_google_news("NSP maintenance", transport=transport))
    assert exc_info.value.status_code == 502
    assert DUMMY_SECRET_KEY not in exc_info.value.message


@pytest.mark.parametrize(
    "status_code,expected_out_status,expected_substr",
    [
        (401, 401, "invalid or missing api key"),
        (403, 403, "account or plan restriction"),
        (429, 429, "rate limit or credit restriction"),
        (500, 502, "upstream service error"),
    ],
)
def test_google_news_upstream_http_errors_and_redaction(
    status_code: int, expected_out_status: int, expected_substr: str
) -> None:
    def handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            status_code,
            json={"message": f"Upstream failed with api_key={DUMMY_SECRET_KEY}"},
        )

    transport = httpx.MockTransport(handler)
    with pytest.raises(ScrapingdogServiceError) as exc_info:
        asyncio.run(search_google_news("UIDAI update", transport=transport))
    assert exc_info.value.status_code == expected_out_status
    assert expected_substr.lower() in exc_info.value.message.lower()
    assert DUMMY_SECRET_KEY not in exc_info.value.message


def test_google_news_timeout_raises_504() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("Timed out", request=request)

    transport = httpx.MockTransport(handler)
    with pytest.raises(ScrapingdogServiceError) as exc_info:
        asyncio.run(search_google_news("PM-KISAN status", transport=transport))
    assert exc_info.value.status_code == 504
    assert "timed out" in exc_info.value.message.lower()
    assert DUMMY_SECRET_KEY not in exc_info.value.message


def test_classify_source_type_official_news_and_unknown_gov() -> None:
    # Registered allowlist HTTPS URLs -> official_notice
    assert (
        classify_source_type(
            "https://scholarships.gov.in/notice",
            "National Scholarship Portal",
            "scholarships.gov.in",
        )
        == "official_notice"
    )
    assert (
        classify_source_type(
            "https://pmkisan.gov.in/Announcements.aspx",
            "PM-KISAN",
            "pmkisan.gov.in",
        )
        == "official_notice"
    )
    # Unknown gov.in outside registered portal allowlist -> NEVER official_notice
    assert (
        classify_source_type(
            "https://someotherministry.gov.in/press-note",
            "Ministry Press Note",
            "someotherministry.gov.in",
        )
        == "other_public_source"
    )
    # Independent news publisher -> news_report
    assert (
        classify_source_type(
            "https://indianexpress.com/article/india/nsp-otr-update-999/",
            "The Indian Express",
            "indianexpress.com",
        )
        == "news_report"
    )
    # Unrecognized public blog/site -> other_public_source
    assert (
        classify_source_type(
            "https://exampleforum.org/nsp-thread",
            "Example Forum",
            "exampleforum.org",
        )
        == "other_public_source"
    )


def test_lookalike_and_unsafe_urls_are_rejected_in_news() -> None:
    transport = httpx.MockTransport(
        lambda _req: httpx.Response(
            200,
            json={
                "news_results": [
                    {
                        "title": "Fake Subdomain Attack",
                        "link": "https://scholarships.gov.in.evil.com/otr",
                        "snippet": "Malicious lookalike",
                    },
                    {
                        "title": "Fake Domain Prefix",
                        "link": "https://fakescholarships.gov.in/notice",
                        "snippet": "Fake gov suffix",
                    },
                    {
                        "title": "Hyphen Spoof Domain",
                        "link": "https://uidai-gov.in/maintenance",
                        "snippet": "Spoofed uidai domain",
                    },
                    {
                        "title": "Loopback IP URL",
                        "link": "http://127.0.0.1:8080/internal",
                        "snippet": "Internal URL",
                    },
                    {
                        "title": "Legitimate PIB Press Note",
                        "link": "https://pib.gov.in/PressReleasePage.aspx?PRID=2100001",
                        "source": "PIB",
                        "snippet": "Official press release regarding PM-KISAN update.",
                    },
                ]
            },
        )
    )
    resp = asyncio.run(search_google_news("NSP PM-KISAN update", transport=transport))
    assert resp.rejected_count == 4
    assert len(resp.news_results) == 1
    assert resp.news_results[0].normalized_domain == "pib.gov.in"


def test_deduplication_across_official_search_and_news_and_missing_dates() -> None:
    search_transport = httpx.MockTransport(
        lambda _req: httpx.Response(
            200,
            headers={"x-credits-remaining": "49000"},
            json={
                "organic_results": [
                    {
                        "title": "NSP OTR AadhaarFaceRD Error 904 Maintenance Notice",
                        "link": "https://scholarships.gov.in/public/notice-otr-904",
                        "snippet": "Scheduled maintenance on 18 Jan 2026 from 01:00 IST.",
                        "source": "scholarships.gov.in",
                        "rank": 1,
                    }
                ]
            },
        )
    )
    news_transport = httpx.MockTransport(
        lambda _req: httpx.Response(
            200,
            headers={"x-credits-remaining": "48995"},
            json={
                "news_results": [
                    # Duplicate by URL + tracking query params
                    {
                        "title": "NSP OTR Maintenance Duplicate",
                        "link": "https://scholarships.gov.in/public/notice-otr-904?utm_source=news",
                        "source": "scholarships.gov.in",
                        "iso_date": "2026-01-17T08:00:00Z",
                        "snippet": "Duplicate of official notice.",
                    },
                    # Valid news item WITH missing date (must stay None, never invented)
                    {
                        "title": "Parivahan Sarathi portal resumes services after glitch",
                        "link": "https://www.livemint.com/news/india/parivahan-sarathi-update-111.html",
                        "source": "Livemint",
                        "snippet": "Users faced brief login disruption without a stated date; deadline is 31 Mar 2026.",
                    },
                    # Valid news item WITH publication_date AND explicit outage date
                    {
                        "title": "Income Tax e-Filing Portal Downtime Notice",
                        "link": "https://indianexpress.com/article/business/income-tax-portal-downtime-222/",
                        "source": "The Indian Express",
                        "iso_date": "2026-02-01T10:30:00Z",
                        "snippet": "Planned portal maintenance on 02 Feb 2026 from 00:00 to 04:00 IST.",
                    },
                ]
            },
        )
    )

    res = asyncio.run(
        get_live_service_updates(
            portal="all",
            category="all",
            source_type="all",
            search_transport=search_transport,
            news_transport=news_transport,
        )
    )
    assert res.duplicate_items_removed >= 1
    # Official notice (scholarships.gov.in) + Livemint (Parivahan) + Indian Express (Income Tax)
    assert res.total == 3
    by_domain = {item.normalized_domain: item for item in res.items}

    nsp_item = by_domain["scholarships.gov.in"]
    assert nsp_item.source_type == "official_notice"
    assert nsp_item.portal_id == "nsp"
    assert nsp_item.publication_date is None
    assert nsp_item.event_date == "18 Jan 2026"

    parivahan_item = by_domain["www.livemint.com"]
    assert parivahan_item.source_type == "news_report"
    assert parivahan_item.portal_id == "parivahan"
    assert parivahan_item.publication_date is None
    # "deadline is 31 Mar 2026" is a deadline, NOT a disruption event date
    assert parivahan_item.event_date is None

    it_item = by_domain["indianexpress.com"]
    assert it_item.source_type == "news_report"
    assert it_item.portal_id == "income_tax"
    assert it_item.publication_date == "01 Feb 2026, 16:00 IST"
    assert it_item.event_date == "02 Feb 2026"
    assert DUMMY_SECRET_KEY not in json.dumps(res.model_dump())


def test_publication_date_ist_and_explicit_event_date_separation() -> None:
    assert parse_publication_date_ist(None) is None
    assert parse_publication_date_ist("   ") is None
    assert parse_publication_date_ist("2025-11-15T18:30:00Z") == "16 Nov 2025, 00:00 IST"
    assert parse_publication_date_ist("2025-11-15") == "15 Nov 2025"

    # Explicit maintenance / outage date extracted cleanly
    assert (
        extract_explicit_event_date(
            "UIDAI myAadhaar portal maintenance on 14 Mar 2026",
            "Services resume in the morning.",
        )
        == "14 Mar 2026"
    )
    # Deadline / installment wording does NOT invent an outage event date
    assert (
        extract_explicit_event_date(
            "NSP scholarship last date extended",
            "Last date is 31 Mar 2026 and installment date is 01 Apr 2026.",
        )
        is None
    )


def test_portal_and_category_mapping_precision() -> None:
    assert map_item_portal("https://pmkisan.gov.in/Home", "Update", "") == ("pm_kisan", "PM-KISAN")
    assert map_item_portal("https://uidai.gov.in/en/", "Notice", "")[0] == "uidai"
    assert map_item_portal("https://parivahan.gov.in/", "Notice", "")[0] == "parivahan"
    assert map_item_portal("https://www.incometax.gov.in/", "Notice", "")[0] == "income_tax"
    assert map_item_portal("https://web.umang.gov.in/", "Notice", "")[0] == "umang"

    # Generic headline should NOT falsely match NSP just because of generic terms
    pid, pname = map_item_portal(
        "https://thehindu.com/news/state-budget-tax-report",
        "State scholarship and tax review announced in assembly",
        "General state assembly update.",
    )
    assert pid is None
    assert pname == "Public Services (General)"

    assert map_item_category("Portal downtime notice", "Server maintenance tonight", None) == "access"
    assert map_item_category("PFMS DBT payment delayed", "Refund credit pending", None) == "payments"
    assert map_item_category("e-KYC mandatory for farmers", "Land seeding status", "pm_kisan") == "farmer"
    assert map_item_category("OTR guidelines published", "Fresh applications", "nsp") == "scholarship"
    assert map_item_category("New digital service handbook released", "Citizens advised to verify details", None) == "announcements"


def test_service_updates_cache_ttl_refresh_and_partial_warning(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    news_calls = 0
    search_calls = 0

    def search_handler(_req: httpx.Request) -> httpx.Response:
        nonlocal search_calls
        search_calls += 1
        return httpx.Response(
            200,
            json={
                "organic_results": [
                    {
                        "title": "UMANG app scheduled maintenance notice",
                        "link": "https://web.umang.gov.in/landing/notice",
                        "snippet": "UMANG portal maintenance on 05 Apr 2026.",
                        "source": "web.umang.gov.in",
                        "rank": 1,
                    }
                ]
            },
        )

    def news_handler(_req: httpx.Request) -> httpx.Response:
        nonlocal news_calls
        news_calls += 1
        return httpx.Response(429, json={"message": "Quota low"})

    search_transport = httpx.MockTransport(search_handler)
    news_transport = httpx.MockTransport(news_handler)

    # Partial failure (news fails with 429, official succeeds) -> partial_warnings returned with valid official item
    first = asyncio.run(
        get_live_service_updates(
            portal="umang",
            search_transport=search_transport,
            news_transport=news_transport,
        )
    )
    assert first.cache_status == "partial_warnings"
    assert first.total == 1
    assert len(first.warnings) == 1
    assert search_calls == 1
    assert news_calls == 1

    # Immediate repeat call hits service-updates cache without extra HTTP calls
    cached = asyncio.run(
        get_live_service_updates(
            portal="umang",
            search_transport=search_transport,
            news_transport=news_transport,
        )
    )
    assert cached.cache_status == "cached"
    assert search_calls == 1
    assert news_calls == 1

    # Refresh bypasses both service-updates cache and scrapingdog cache
    refreshed = asyncio.run(
        get_live_service_updates(
            portal="umang",
            refresh=True,
            search_transport=search_transport,
            news_transport=news_transport,
        )
    )
    assert search_calls == 2
    assert news_calls == 2
    assert refreshed.total == 1

    # Simulate TTL expiry (>1800s)
    fake_now = 100_000.0
    monkeypatch.setattr(service_updates_service.time, "monotonic", lambda: fake_now)
    clear_service_updates_cache()
    clear_search_cache()
    t0 = asyncio.run(
        get_live_service_updates(
            portal="umang",
            search_transport=search_transport,
            news_transport=news_transport,
        )
    )
    assert t0.cache_status == "partial_warnings"
    fake_now += 1805.0
    t1 = asyncio.run(
        get_live_service_updates(
            portal="umang",
            search_transport=search_transport,
            news_transport=news_transport,
        )
    )
    assert t1.cache_status == "partial_warnings"
    assert search_calls == 4


def test_api_service_updates_endpoint_returns_structured_payload_and_errors(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def fake_service_updates(**kwargs):
        assert kwargs["portal"] == "nsp"
        assert kwargs["category"] == "scholarship"
        assert kwargs["language"] == "hi"
        return service_updates_service.ServiceUpdatesResponse(
            items=[],
            total=0,
            fetched_at="01 Dec 2026, 04:00 IST",
            cache_status="fresh",
            warnings=[],
        )

    monkeypatch.setattr(main, "get_live_service_updates", fake_service_updates)
    resp = client.get("/api/service-updates?portal=nsp&category=scholarship&language=hi")
    assert resp.status_code == 200
    data = resp.json()
    assert data["cache_status"] == "fresh"
    assert data["total"] == 0
    assert DUMMY_SECRET_KEY not in resp.text

    async def fake_error(**_kwargs):
        raise ScrapingdogServiceError("Rate limited", status_code=429)

    monkeypatch.setattr(main, "get_live_service_updates", fake_error)
    err_resp = client.get("/api/service-updates?refresh=true")
    assert err_resp.status_code == 429
    assert "Rate limited" in err_resp.json()["detail"]
    assert DUMMY_SECRET_KEY not in err_resp.text
