import asyncio
from datetime import datetime, timezone
import ssl
import time
from typing import Optional

import httpx
import truststore

from schemas.portal_health import (
    PortalDirectCheckResult,
    PortalHealthItem,
    PortalHealthOverallSummary,
    PortalHealthResponse,
    PortalHealthStatus,
    PortalScraperCheckResult,
)
from services.scrapingdog_health_service import check_portal_via_scrapingdog


class PredefinedPortal:
    def __init__(self, id: str, name: str, url: str, domain: str) -> None:
        self.id = id
        self.name = name
        self.url = url
        self.domain = domain


# Strictly predefined canonical official portal URLs; arbitrary user URLs are never accepted.
PREDEFINED_PORTALS: tuple[PredefinedPortal, ...] = (
    PredefinedPortal(
        id="uidai",
        name="UIDAI",
        url="https://uidai.gov.in/",
        domain="uidai.gov.in",
    ),
    PredefinedPortal(
        id="incometax",
        name="Income Tax",
        url="https://www.incometax.gov.in/",
        domain="www.incometax.gov.in",
    ),
    PredefinedPortal(
        id="nsp",
        name="National Scholarship Portal",
        url="https://scholarships.gov.in/",
        domain="scholarships.gov.in",
    ),
    PredefinedPortal(
        id="umang",
        name="UMANG",
        url="https://web.umang.gov.in/",
        domain="web.umang.gov.in",
    ),
    PredefinedPortal(
        id="parivahan",
        name="Parivahan",
        url="https://parivahan.gov.in/",
        domain="parivahan.gov.in",
    ),
    PredefinedPortal(
        id="pm_kisan",
        name="PM-KISAN",
        url="https://pmkisan.gov.in/",
        domain="pmkisan.gov.in",
    ),
)

REQUEST_TIMEOUT = httpx.Timeout(connect=5.0, read=6.0, write=5.0, pool=5.0)
REQUEST_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-IN,en;q=0.9,hi;q=0.8",
    "Cache-Control": "no-cache",
}
MAX_CONCURRENT_CHECKS = 4
CACHE_TTL_SECONDS = 60

_HEALTH_CACHE: Optional[tuple[float, PortalHealthResponse]] = None
_INFLIGHT_HEALTH_LOCK = asyncio.Lock()


def clear_portal_health_cache() -> None:
    """Clear the short-lived portal health cache (useful in tests)."""
    global _HEALTH_CACHE
    _HEALTH_CACHE = None


def _create_ssl_context() -> ssl.SSLContext:
    """
    Create a strictly verified SSL context using the OS native trust store
    so valid government portals with AIA-linked intermediates validate properly
    without ever disabling certificate or hostname verification.
    """
    return truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)  # type: ignore[return-value]


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def classify_http_status(status_code: int) -> tuple[PortalHealthStatus, str]:
    """Classify a verified HTTP status code into explicit reachability categories."""
    if 200 <= status_code < 400:
        return "reachable", f"HTTP {status_code}"
    if status_code in (401, 403, 429):
        return "unable_to_verify", f"HTTP {status_code} (access restricted)"
    if 400 <= status_code < 600:
        return "responding_with_error", f"HTTP {status_code} (portal returned an error)"
    return "unable_to_verify", f"HTTP {status_code} (inconclusive)"


def _is_tls_error(exc: BaseException) -> bool:
    """Return True if an exception chain stems from a TLS/SSL certificate or handshake issue."""
    seen: set[int] = set()
    cur: Optional[BaseException] = exc
    while cur is not None and id(cur) not in seen:
        seen.add(id(cur))
        if isinstance(cur, ssl.SSLError):
            return True
        msg = str(cur).lower()
        if any(token in msg for token in ("ssl", "tls", "certificate", "handshake")):
            return True
        cur = cur.__cause__ or cur.__context__
    return False


async def _probe_portal_headers(
    client: httpx.AsyncClient,
    url: str,
) -> int:
    """
    Check homepage reachability without downloading full webpage bodies.
    Sends HEAD first; if HEAD returns any status >= 400, retries using a streamed GET
    so unusual HEAD responses (such as 404 or 500 on portal gateways) are verified via GET.
    """
    head_response = await client.head(url)
    if head_response.status_code >= 400:
        async with client.stream("GET", url) as get_response:
            return get_response.status_code
    return head_response.status_code


async def _run_direct_check(
    portal: PredefinedPortal,
    client: httpx.AsyncClient,
) -> PortalDirectCheckResult:
    """Run direct HTTPX verification (HEAD + GET fallback) strictly verifying TLS."""
    started = time.perf_counter()
    checked_at = _utc_now_iso()

    try:
        status_code = await _probe_portal_headers(client, portal.url)
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        status, detail = classify_http_status(status_code)
        return PortalDirectCheckResult(
            status=status,
            http_status=status_code,
            response_time_ms=elapsed_ms,
            checked_at=checked_at,
            detail=detail,
        )
    except httpx.TimeoutException:
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        return PortalDirectCheckResult(
            status="timed_out",
            http_status=None,
            response_time_ms=elapsed_ms,
            checked_at=checked_at,
            detail="Request timed out",
        )
    except httpx.ConnectError as exc:
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        if _is_tls_error(exc):
            return PortalDirectCheckResult(
                status="unable_to_verify",
                http_status=None,
                response_time_ms=elapsed_ms,
                checked_at=checked_at,
                detail="TLS/SSL verification failed",
            )
        return PortalDirectCheckResult(
            status="unreachable",
            http_status=None,
            response_time_ms=elapsed_ms,
            checked_at=checked_at,
            detail="Connection or DNS failure",
        )
    except httpx.HTTPError:
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        return PortalDirectCheckResult(
            status="unable_to_verify",
            http_status=None,
            response_time_ms=elapsed_ms,
            checked_at=checked_at,
            detail="Inconclusive HTTP verification error",
        )


def combine_verification_results(
    direct: PortalDirectCheckResult,
    scraper: Optional[PortalScraperCheckResult],
) -> tuple[PortalHealthStatus, Optional[int], str]:
    """
    Combine independent Direct HTTPX and Scrapingdog General Scraper results into an
    honest health assessment without assuming Scrapingdog HTTP 200 means origin HTTP 200.
    """
    if scraper is None:
        return direct.status, direct.http_status, direct.detail

    # Case E: Genuine origin error confirmed via direct GET or reliable origin metadata.
    if direct.status == "responding_with_error":
        return (
            "responding_with_error",
            direct.http_status,
            f"Direct {direct.detail} · Scraper: {scraper.detail}",
        )
    if (
        direct.status != "reachable"
        and scraper.origin_http_status is not None
        and 500 <= scraper.origin_http_status <= 599
    ):
        return (
            "responding_with_error",
            scraper.origin_http_status,
            f"Origin returned HTTP {scraper.origin_http_status} via scraper · Direct: {direct.detail}",
        )

    # Case A: Both Direct HTTPX and Scrapingdog succeeded cleanly.
    if direct.status == "reachable" and scraper.usable_content:
        return (
            "reachable",
            direct.http_status,
            f"Direct {direct.detail} · Scrapingdog verified usable HTML",
        )

    # Case B: Direct blocked/restricted/timeout/unreachable, yet Scrapingdog retrieved usable HTML.
    if scraper.usable_content:
        return (
            "reachable",
            direct.http_status,
            f"Reachable via Scrapingdog scraper; direct request restricted ({direct.detail})",
        )

    # Case C: Direct succeeded, but Scrapingdog failed / empty / blocked / challenge / rate-limited.
    if direct.status == "reachable":
        return (
            "reachable",
            direct.http_status,
            f"Direct {direct.detail} reachable; Scrapingdog retrieval unavailable ({scraper.detail})",
        )

    # Case D: Both methods failed or returned unusable output.
    if direct.status == "timed_out" and scraper.status in ("timed_out", "failed", "not_configured"):
        return (
            "timed_out",
            None,
            f"Direct request timed out · Scraper: {scraper.detail}",
        )

    if direct.status == "unreachable" and scraper.status in ("failed", "timed_out"):
        return (
            "unreachable",
            None,
            f"Direct connection failed · Scraper: {scraper.detail}",
        )

    # All remaining inconclusive cases (WAF/403/429, CAPTCHA, challenge, empty HTML, TLS, or scraper auth/rate limit)
    return (
        "unable_to_verify",
        direct.http_status,
        f"Direct: {direct.detail} · Scraper: {scraper.detail}",
    )


async def check_single_portal(
    portal: PredefinedPortal,
    client: httpx.AsyncClient,
    *,
    include_scraper: bool = True,
    scraper_transport: Optional[httpx.AsyncBaseTransport] = None,
) -> PortalHealthItem:
    """Check one predefined portal with Direct HTTPX and optional Scrapingdog General Scraper."""
    if include_scraper:
        direct_res, scraper_res = await asyncio.gather(
            _run_direct_check(portal, client),
            check_portal_via_scrapingdog(
                portal.url,
                portal_id=portal.id,
                transport=scraper_transport,
            ),
        )
    else:
        direct_res = await _run_direct_check(portal, client)
        scraper_res = None

    combined_status, combined_http_status, combined_detail = combine_verification_results(
        direct_res, scraper_res
    )
    response_time_ms = (
        direct_res.response_time_ms
        if direct_res.response_time_ms is not None
        else (scraper_res.response_time_ms if scraper_res else None)
    )

    return PortalHealthItem(
        id=portal.id,
        name=portal.name,
        url=portal.url,
        domain=portal.domain,
        http_status=combined_http_status,
        status=combined_status,
        checked_at=direct_res.checked_at,
        response_time_ms=response_time_ms,
        detail=combined_detail,
        direct_check=direct_res,
        scraper_check=scraper_res,
    )


def _compute_overall_summary(items: list[PortalHealthItem]) -> PortalHealthOverallSummary:
    return PortalHealthOverallSummary(
        total_portals=len(items),
        reachable_count=sum(1 for i in items if i.status == "reachable"),
        responding_with_error_count=sum(1 for i in items if i.status == "responding_with_error"),
        unable_to_verify_count=sum(1 for i in items if i.status == "unable_to_verify"),
        timed_out_count=sum(1 for i in items if i.status == "timed_out"),
        unreachable_count=sum(1 for i in items if i.status == "unreachable"),
        direct_reachable_count=sum(
            1 for i in items if (i.direct_check and i.direct_check.status == "reachable")
        ),
        scraper_usable_count=sum(
            1 for i in items if (i.scraper_check and i.scraper_check.usable_content)
        ),
    )


async def check_all_portals(
    transport: Optional[httpx.AsyncBaseTransport] = None,
    *,
    scraper_transport: Optional[httpx.AsyncBaseTransport] = None,
    include_scraper: Optional[bool] = None,
    use_cache: bool = True,
) -> PortalHealthResponse:
    """
    Concurrently verify all 6 predefined official portals using Direct HTTPX + Scrapingdog
    General Scraper (`/scrape`, dynamic=false) with bounded concurrency, in-flight deduplication,
    and a 60-second cache.
    """
    global _HEALTH_CACHE

    now = time.monotonic()
    if use_cache and _HEALTH_CACHE is not None:
        expires_at, cached_response = _HEALTH_CACHE
        if expires_at > now:
            return cached_response.model_copy(update={"cached": True})
        _HEALTH_CACHE = None

    effective_include_scraper = (
        include_scraper
        if include_scraper is not None
        else (transport is None or scraper_transport is not None)
    )

    async with _INFLIGHT_HEALTH_LOCK:
        # Re-check cache after acquiring in-flight lock so simultaneous requests share 1 run.
        now_locked = time.monotonic()
        if use_cache and _HEALTH_CACHE is not None:
            expires_at, cached_response = _HEALTH_CACHE
            if expires_at > now_locked:
                return cached_response.model_copy(update={"cached": True})
            _HEALTH_CACHE = None

        semaphore = asyncio.Semaphore(MAX_CONCURRENT_CHECKS)

        async def _bounded_check(
            portal: PredefinedPortal, client: httpx.AsyncClient
        ) -> PortalHealthItem:
            async with semaphore:
                return await check_single_portal(
                    portal,
                    client,
                    include_scraper=effective_include_scraper,
                    scraper_transport=scraper_transport,
                )

        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT,
            follow_redirects=True,
            headers=REQUEST_HEADERS,
            verify=_create_ssl_context(),
            transport=transport,
        ) as client:
            results = list(
                await asyncio.gather(
                    *(_bounded_check(portal, client) for portal in PREDEFINED_PORTALS)
                )
            )

        response = PortalHealthResponse(
            checked_at=_utc_now_iso(),
            cached=False,
            note=(
                "Dual-verified basic homepage availability (Direct HTTPX + Scrapingdog General Scraper). "
                "A reachable homepage does not guarantee that login, e-KYC, or payment services work."
            ),
            overall_summary=_compute_overall_summary(results),
            portals=results,
        )

        if use_cache:
            _HEALTH_CACHE = (time.monotonic() + CACHE_TTL_SECONDS, response)

        return response
