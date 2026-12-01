import asyncio
import ssl
import sys
from pathlib import Path

from fastapi.testclient import TestClient
import httpx
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
from services import portal_health_service  # noqa: E402
from services.portal_health_service import (  # noqa: E402
    CACHE_TTL_SECONDS,
    PREDEFINED_PORTALS,
    _create_ssl_context,
    check_all_portals,
    clear_portal_health_cache,
)

client = TestClient(main.app)


@pytest.fixture(autouse=True)
def reset_health_cache() -> None:
    clear_portal_health_cache()


def test_predefined_portals_match_six_canonical_urls() -> None:
    urls = {p.id: p.url for p in PREDEFINED_PORTALS}
    assert urls == {
        "uidai": "https://uidai.gov.in/",
        "incometax": "https://www.incometax.gov.in/",
        "nsp": "https://scholarships.gov.in/",
        "umang": "https://web.umang.gov.in/",
        "parivahan": "https://parivahan.gov.in/",
        "pm_kisan": "https://pmkisan.gov.in/",
    }


def test_head_404_and_head_500_retry_with_get_200_and_browser_headers() -> None:
    """HEAD 404 (NSP) and HEAD 500 (UIDAI) must fall back to streamed GET before classifying."""
    seen_requests: list[tuple[str, str, str, str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen_requests.append(
            (
                request.url.host,
                request.method,
                request.headers.get("user-agent", ""),
                request.headers.get("accept-language", ""),
            )
        )
        host = request.url.host
        if host == "uidai.gov.in":
            return httpx.Response(500 if request.method == "HEAD" else 200)
        if host == "scholarships.gov.in":
            return httpx.Response(404 if request.method == "HEAD" else 200)
        return httpx.Response(200)

    result = asyncio.run(check_all_portals(transport=httpx.MockTransport(handler)))
    by_id = {item.id: item for item in result.portals}

    assert by_id["uidai"].status == "reachable"
    assert by_id["uidai"].http_status == 200
    assert by_id["nsp"].status == "reachable"
    assert by_id["nsp"].http_status == 200
    assert by_id["incometax"].status == "reachable"
    assert by_id["umang"].status == "reachable"
    assert by_id["parivahan"].status == "reachable"
    assert by_id["pm_kisan"].status == "reachable"

    assert ("uidai.gov.in", "HEAD") in [(h, m) for h, m, _, _ in seen_requests]
    assert ("uidai.gov.in", "GET") in [(h, m) for h, m, _, _ in seen_requests]
    assert ("scholarships.gov.in", "HEAD") in [(h, m) for h, m, _, _ in seen_requests]
    assert ("scholarships.gov.in", "GET") in [(h, m) for h, m, _, _ in seen_requests]
    assert all("Mozilla/5.0" in ua and "en-IN" in al for _, _, ua, al in seen_requests)


def test_get_404_500_403_429_timeout_dns_tls_classification() -> None:
    """Distinguish reachable, responding_with_error, unable_to_verify, timed_out, unreachable."""
    def handler(request: httpx.Request) -> httpx.Response:
        host = request.url.host
        if host == "uidai.gov.in":
            # Confirmed 500 even on GET
            return httpx.Response(500)
        if host == "scholarships.gov.in":
            # Confirmed 404 even on GET
            return httpx.Response(404)
        if host == "www.incometax.gov.in":
            # Access blocked (403)
            return httpx.Response(403)
        if host == "web.umang.gov.in":
            # Rate limited (429)
            return httpx.Response(429)
        if host == "parivahan.gov.in":
            # Timeout
            raise httpx.ReadTimeout("Simulated timeout", request=request)
        if host == "pmkisan.gov.in":
            # DNS/connection failure
            raise httpx.ConnectError("Simulated DNS resolution failure", request=request)
        raise AssertionError(f"Unexpected host: {host}")

    result = asyncio.run(check_all_portals(transport=httpx.MockTransport(handler)))
    by_id = {item.id: item for item in result.portals}

    assert by_id["uidai"].status == "responding_with_error"
    assert by_id["uidai"].http_status == 500
    assert by_id["nsp"].status == "responding_with_error"
    assert by_id["nsp"].http_status == 404
    assert by_id["incometax"].status == "unable_to_verify"
    assert by_id["incometax"].http_status == 403
    assert by_id["umang"].status == "unable_to_verify"
    assert by_id["umang"].http_status == 429
    assert by_id["parivahan"].status == "timed_out"
    assert by_id["parivahan"].http_status is None
    assert "timed out" in by_id["parivahan"].detail.lower()
    assert by_id["pm_kisan"].status == "unreachable"
    assert by_id["pm_kisan"].http_status is None

    # TLS error must classify as unable_to_verify rather than unreachable
    clear_portal_health_cache()

    def tls_handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "uidai.gov.in":
            err = httpx.ConnectError("SSL certificate verify failed", request=request)
            err.__cause__ = ssl.SSLCertVerificationError("certificate verify failed")
            raise err
        return httpx.Response(200)

    tls_result = asyncio.run(check_all_portals(transport=httpx.MockTransport(tls_handler)))
    tls_uidai = next(p for p in tls_result.portals if p.id == "uidai")
    assert tls_uidai.status == "unable_to_verify"
    assert "tls" in tls_uidai.detail.lower()


def test_redirects_and_short_cache_behavior(monkeypatch: pytest.MonkeyPatch) -> None:
    """Redirects resolve to final 200 status and 60s cache prevents duplicate outbound calls."""
    call_count = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal call_count
        call_count += 1
        if request.url.host == "uidai.gov.in" and request.url.path == "/":
            return httpx.Response(301, headers={"Location": "https://uidai.gov.in/en/"})
        return httpx.Response(200)

    fake_now = 1000.0
    monkeypatch.setattr(portal_health_service.time, "monotonic", lambda: fake_now)
    transport = httpx.MockTransport(handler)

    first = asyncio.run(check_all_portals(transport=transport))
    assert first.cached is False
    # 5 direct portals + 2 hops (301 -> /en/) for uidai.gov.in = 7 requests
    assert call_count == 7
    by_id = {item.id: item for item in first.portals}
    assert by_id["uidai"].status == "reachable"
    assert by_id["uidai"].http_status == 200

    # Immediate repeat within 60s returns cached response with zero new HTTP requests
    fake_now = 1000.0 + (CACHE_TTL_SECONDS - 5)
    second = asyncio.run(check_all_portals(transport=transport))
    assert second.cached is True
    assert call_count == 7

    # After 60s TTL expires, probes run again cleanly
    fake_now = 1000.0 + CACHE_TTL_SECONDS + 1
    third = asyncio.run(check_all_portals(transport=transport))
    assert third.cached is False
    assert call_count == 14


def test_portal_health_endpoint_ignores_arbitrary_urls_and_preserves_disclaimer(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    allowed_hosts = {p.domain for p in PREDEFINED_PORTALS}

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.host in allowed_hosts
        return httpx.Response(200)

    transport = httpx.MockTransport(handler)

    async def mocked_check_all_portals(use_cache: bool = True):
        return await check_all_portals(transport=transport, use_cache=use_cache)

    monkeypatch.setattr(main, "check_all_portals", mocked_check_all_portals)

    response = client.get("/api/portal-health?url=https://evil.example.com")
    assert response.status_code == 200
    data = response.json()

    assert len(data["portals"]) == 6
    assert {p["url"] for p in data["portals"]} == {p.url for p in PREDEFINED_PORTALS}
    assert all(p["status"] == "reachable" for p in data["portals"])
    assert "does not guarantee" in data["note"].lower()


def test_ssl_context_enforces_strict_verification_and_handles_cert_verify_failed() -> None:
    """SSL context must keep verification + hostname checks enabled; TLS errors stay unable_to_verify."""
    ssl_ctx = _create_ssl_context()
    assert ssl_ctx.verify_mode == ssl.CERT_REQUIRED
    assert ssl_ctx.check_hostname is True

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "pmkisan.gov.in":
            err = httpx.ConnectError(
                "[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: unable to get local issuer certificate",
                request=request,
            )
            err.__cause__ = ssl.SSLCertVerificationError(
                1,
                "[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: unable to get local issuer certificate",
            )
            raise err
        return httpx.Response(200)

    result = asyncio.run(check_all_portals(transport=httpx.MockTransport(handler)))
    by_id = {p.id: p for p in result.portals}
    assert by_id["pm_kisan"].status == "unable_to_verify"
    assert by_id["pm_kisan"].http_status is None
    assert "tls" in by_id["pm_kisan"].detail.lower()
    assert by_id["uidai"].status == "reachable"


# ---------------------------------------------------------------------------
# Dual Verification (Direct HTTPX + Scrapingdog General Scraper) Scenarios
# ---------------------------------------------------------------------------


_SAMPLE_PORTAL_HTML = """
<!doctype html>
<html>
  <head><title>Official Government Portal Home</title></head>
  <body>
    <main>
      <h1>National Citizen Services Portal</h1>
      <p>Track applications, verify registration status, and access official forms online.</p>
    </main>
  </body>
</html>
"""


def _mock_scraper_transport_factory(
    handler_fn,
) -> httpx.MockTransport:
    return httpx.MockTransport(handler_fn)


def test_dual_check_case_a_both_succeed_and_never_conflate_scraper_http_200(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", "test-secret-key-case-a")
    scraper_calls: list[dict[str, str]] = []

    def direct_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200)

    def scraper_handler(request: httpx.Request) -> httpx.Response:
        assert request.url.host == "api.scrapingdog.com"
        assert request.url.path == "/scrape"
        params = dict(request.url.params)
        scraper_calls.append(params)
        assert params["dynamic"] == "false"
        assert params["api_key"] == "test-secret-key-case-a"
        # Scrapingdog returns HTTP 200 with HTML, without origin status headers
        return httpx.Response(200, text=_SAMPLE_PORTAL_HTML, headers={"content-type": "text/html"})

    result = asyncio.run(
        check_all_portals(
            transport=httpx.MockTransport(direct_handler),
            scraper_transport=_mock_scraper_transport_factory(scraper_handler),
            include_scraper=True,
        )
    )

    assert len(scraper_calls) == 6
    assert result.overall_summary is not None
    assert result.overall_summary.total_portals == 6
    assert result.overall_summary.reachable_count == 6
    assert result.overall_summary.direct_reachable_count == 6
    assert result.overall_summary.scraper_usable_count == 6

    serialized = result.model_dump_json()
    assert "test-secret-key-case-a" not in serialized

    for item in result.portals:
        assert item.status == "reachable"
        assert item.direct_check is not None
        assert item.direct_check.status == "reachable"
        assert item.direct_check.http_status == 200
        assert item.scraper_check is not None
        assert item.scraper_check.status == "success"
        assert item.scraper_check.usable_content is True
        # Must NOT infer origin HTTP 200 purely from Scrapingdog's HTTP 200 wrapper
        assert item.scraper_check.origin_http_status is None


def test_dual_check_case_b_direct_blocked_or_tls_failed_but_scraper_succeeds(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", "test-secret-key-case-b")

    def direct_handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "pmkisan.gov.in":
            raise httpx.ConnectError("TLS verify failed", request=request)
        if request.url.host == "uidai.gov.in":
            return httpx.Response(403)
        return httpx.Response(200)

    def scraper_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text=_SAMPLE_PORTAL_HTML, headers={"content-type": "text/html"})

    result = asyncio.run(
        check_all_portals(
            transport=httpx.MockTransport(direct_handler),
            scraper_transport=_mock_scraper_transport_factory(scraper_handler),
            include_scraper=True,
        )
    )
    by_id = {p.id: p for p in result.portals}

    assert by_id["pm_kisan"].direct_check is not None
    assert by_id["pm_kisan"].direct_check.status == "unable_to_verify"
    assert by_id["pm_kisan"].scraper_check is not None
    assert by_id["pm_kisan"].scraper_check.status == "success"
    assert by_id["pm_kisan"].scraper_check.usable_content is True
    assert by_id["pm_kisan"].status == "reachable"

    # Notice direct HTTP 403 WAF block recovered via usable scraper content
    assert by_id["uidai"].direct_check is not None
    assert by_id["uidai"].direct_check.http_status == 403
    assert by_id["uidai"].status == "reachable"


def test_dual_check_case_c_direct_succeeds_while_scraper_fails(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", "test-secret-key-case-c")

    def direct_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200)

    def scraper_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(502, json={"success": False, "message": "Upstream error"})

    result = asyncio.run(
        check_all_portals(
            transport=httpx.MockTransport(direct_handler),
            scraper_transport=_mock_scraper_transport_factory(scraper_handler),
            include_scraper=True,
        )
    )
    assert all(p.status == "reachable" for p in result.portals)
    assert all(p.direct_check is not None and p.direct_check.status == "reachable" for p in result.portals)
    assert all(p.scraper_check is not None and p.scraper_check.status == "failed" for p in result.portals)
    assert result.overall_summary is not None
    assert result.overall_summary.direct_reachable_count == 6
    assert result.overall_summary.scraper_usable_count == 0


def test_dual_check_case_d_both_fail_and_case_e_origin_5xx(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", "test-secret-key-case-de")

    def direct_handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "scholarships.gov.in":
            return httpx.Response(503)
        if request.url.host == "web.umang.gov.in":
            raise httpx.ReadTimeout("Timed out", request=request)
        return httpx.Response(403)

    def scraper_handler(request: httpx.Request) -> httpx.Response:
        target = request.url.params.get("url", "")
        if "scholarships.gov.in" in target:
            return httpx.Response(
                200,
                text="<html><body>503 Service Unavailable</body></html>",
                headers={"x-origin-status": "503", "content-type": "text/html"},
            )
        if "web.umang.gov.in" in target:
            raise httpx.ReadTimeout("Scraper timed out", request=request)
        return httpx.Response(200, text="<html><body>Access Denied by WAF</body></html>")

    result = asyncio.run(
        check_all_portals(
            transport=httpx.MockTransport(direct_handler),
            scraper_transport=_mock_scraper_transport_factory(scraper_handler),
            include_scraper=True,
        )
    )
    by_id = {p.id: p for p in result.portals}

    # Case E: genuine 5xx server error stays responding_with_error
    assert by_id["nsp"].status == "responding_with_error"
    assert by_id["nsp"].http_status == 503
    assert by_id["nsp"].scraper_check is not None
    assert by_id["nsp"].scraper_check.origin_http_status == 503
    assert by_id["nsp"].scraper_check.usable_content is False

    # Case D: both timed out -> timed_out
    assert by_id["umang"].status == "timed_out"
    assert by_id["umang"].scraper_check is not None
    assert by_id["umang"].scraper_check.status == "timed_out"

    # Case D: direct 403 + scraper access denied -> unable_to_verify
    assert by_id["uidai"].status == "unable_to_verify"
    assert by_id["uidai"].scraper_check is not None
    assert by_id["uidai"].scraper_check.status == "blocked"


def test_scrapingdog_html_classifications_and_error_states() -> None:
    from services.scrapingdog_health_service import (
        check_portal_via_scrapingdog,
        inspect_scraped_html,
    )

    assert inspect_scraped_html("")[0] == "empty_html"
    assert inspect_scraped_html("   <html><head><title></title></head><body></body></html>   ")[0] == "empty_html"
    assert inspect_scraped_html("<html><body><div class='g-recaptcha'>Verify you are human</div></body></html>")[0] == "captcha"
    assert inspect_scraped_html("<html><title>Just a moment...</title><body>Checking your browser before accessing</body></html>")[0] == "challenge"
    assert inspect_scraped_html("<html><body><h1>Access Denied</h1><p>Forbidden</p></body></html>")[0] == "blocked"

    status, usable, title, _ = inspect_scraped_html(_SAMPLE_PORTAL_HTML)
    assert status == "success"
    assert usable is True
    assert title == "Official Government Portal Home"

    # 401 auth failure + 429 rate limit + timeout + zero key exposure
    secret = "sd-secret-leak-check-999"

    auth_res = asyncio.run(
        check_portal_via_scrapingdog(
            "https://uidai.gov.in/",
            portal_id="uidai",
            api_key=secret,
            transport=httpx.MockTransport(
                lambda req: httpx.Response(401, json={"message": f"Invalid key {secret}"})
            ),
        )
    )
    assert auth_res.status == "auth_failed"
    assert auth_res.usable_content is False
    assert secret not in auth_res.detail

    rate_res = asyncio.run(
        check_portal_via_scrapingdog(
            "https://uidai.gov.in/",
            portal_id="uidai",
            api_key=secret,
            transport=httpx.MockTransport(
                lambda req: httpx.Response(429, json={"message": "Rate limit exceeded"})
            ),
        )
    )
    assert rate_res.status == "rate_limited"
    assert rate_res.usable_content is False

    def raise_timeout(req: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout(f"timeout api_key={secret}", request=req)

    timeout_res = asyncio.run(
        check_portal_via_scrapingdog(
            "https://uidai.gov.in/",
            portal_id="uidai",
            api_key=secret,
            transport=httpx.MockTransport(raise_timeout),
        )
    )
    assert timeout_res.status == "timed_out"
    assert secret not in timeout_res.detail


def test_portal_health_refresh_parameter_and_inflight_dedup(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from services import portal_health_service

    monkeypatch.setenv("SCRAPINGDOG_API_KEY", "test-secret-dedup")
    portal_health_service.clear_portal_health_cache()

    scraper_call_count = 0

    def direct_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200)

    def scraper_handler(request: httpx.Request) -> httpx.Response:
        nonlocal scraper_call_count
        scraper_call_count += 1
        return httpx.Response(200, text=_SAMPLE_PORTAL_HTML, headers={"content-type": "text/html"})

    direct_transport = httpx.MockTransport(direct_handler)
    scraper_transport = httpx.MockTransport(scraper_handler)

    async def run_concurrent() -> tuple:
        return await asyncio.gather(
            check_all_portals(
                transport=direct_transport,
                scraper_transport=scraper_transport,
                include_scraper=True,
                use_cache=True,
            ),
            check_all_portals(
                transport=direct_transport,
                scraper_transport=scraper_transport,
                include_scraper=True,
                use_cache=True,
            ),
        )

    first, second = asyncio.run(run_concurrent())
    # In-flight lock + cache ensure Scrapingdog is invoked once per portal (6 total), not 12!
    assert scraper_call_count == 6
    assert (first.cached is False and second.cached is True) or (
        second.cached is False and first.cached is True
    )

    # Endpoint supports ?refresh=true -> passes use_cache=False
    seen_use_cache: list[bool] = []

    async def spy_check_all_portals(use_cache: bool = True):
        seen_use_cache.append(use_cache)
        return await check_all_portals(
            transport=direct_transport,
            scraper_transport=scraper_transport,
            include_scraper=True,
            use_cache=use_cache,
        )

    monkeypatch.setattr(main, "check_all_portals", spy_check_all_portals)

    res_cached = client.get("/api/portal-health")
    assert res_cached.status_code == 200
    res_refresh = client.get("/api/portal-health?refresh=true")
    assert res_refresh.status_code == 200
    assert seen_use_cache == [True, False]
    assert res_refresh.json()["overall_summary"]["total_portals"] == 6
    assert "test-secret-dedup" not in res_refresh.text
