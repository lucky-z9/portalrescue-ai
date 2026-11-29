import asyncio
from dataclasses import dataclass
from datetime import datetime, timezone
import time
from typing import Optional

import httpx

from schemas.portal_health import (
    PortalHealthItem,
    PortalHealthResponse,
    PortalHealthStatus,
)


@dataclass(frozen=True)
class PredefinedPortal:
    id: str
    name: str
    url: str
    domain: str


# Strictly predefined official portal URLs; arbitrary user URLs are never accepted.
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
)

REQUEST_TIMEOUT = httpx.Timeout(connect=5.0, read=6.0, write=5.0, pool=5.0)
REQUEST_HEADERS = {
    "User-Agent": "PortalRescue-AI-HealthCheck/0.1 (+https://github.com)",
    "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
}


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def classify_http_status(status_code: int) -> tuple[PortalHealthStatus, str]:
    """Classify an HTTP status code into the 4 defined reachability categories."""
    if 200 <= status_code < 400:
        return "Reachable", f"HTTP {status_code}"
    if status_code in (401, 403, 429):
        return "Unable to Verify", f"HTTP {status_code} (access restricted)"
    if status_code >= 500:
        return "Unable to Verify", f"HTTP {status_code} (server error)"
    return "Unable to Verify", f"HTTP {status_code} (inconclusive)"


async def _probe_portal_headers(
    client: httpx.AsyncClient,
    url: str,
) -> int:
    """
    Check reachability without downloading full webpage bodies.
    Uses HEAD first and falls back to streamed GET (headers only) if HEAD is rejected.
    """
    response = await client.head(url)
    if response.status_code in (403, 405, 501):
        async with client.stream("GET", url) as get_response:
            return get_response.status_code
    return response.status_code


async def check_single_portal(
    portal: PredefinedPortal,
    client: httpx.AsyncClient,
) -> PortalHealthItem:
    """Check one predefined portal safely, isolating any network or HTTP errors."""
    started = time.perf_counter()
    checked_at = _utc_now_iso()

    try:
        status_code = await _probe_portal_headers(client, portal.url)
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        status, detail = classify_http_status(status_code)
        return PortalHealthItem(
            id=portal.id,
            name=portal.name,
            url=portal.url,
            domain=portal.domain,
            http_status=status_code,
            status=status,
            checked_at=checked_at,
            response_time_ms=elapsed_ms,
            detail=detail,
        )
    except httpx.TimeoutException:
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        return PortalHealthItem(
            id=portal.id,
            name=portal.name,
            url=portal.url,
            domain=portal.domain,
            http_status=None,
            status="Unable to Verify",
            checked_at=checked_at,
            response_time_ms=elapsed_ms,
            detail="Request timed out",
        )
    except httpx.ConnectError:
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        return PortalHealthItem(
            id=portal.id,
            name=portal.name,
            url=portal.url,
            domain=portal.domain,
            http_status=None,
            status="Unreachable",
            checked_at=checked_at,
            response_time_ms=elapsed_ms,
            detail="Connection or DNS failure",
        )
    except httpx.HTTPError:
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        return PortalHealthItem(
            id=portal.id,
            name=portal.name,
            url=portal.url,
            domain=portal.domain,
            http_status=None,
            status="Unable to Verify",
            checked_at=checked_at,
            response_time_ms=elapsed_ms,
            detail="Inconclusive HTTP transport error",
        )


async def check_all_portals(
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> PortalHealthResponse:
    """Concurrently check all 4 predefined official portals."""
    async with httpx.AsyncClient(
        timeout=REQUEST_TIMEOUT,
        follow_redirects=True,
        headers=REQUEST_HEADERS,
        transport=transport,
    ) as client:
        results = await asyncio.gather(
            *(check_single_portal(portal, client) for portal in PREDEFINED_PORTALS)
        )

    return PortalHealthResponse(
        checked_at=_utc_now_iso(),
        note=(
            "Checks basic website HTTP reachability only. A reachable homepage does "
            "not guarantee that login, e-KYC, or payment services on a portal are working."
        ),
        portals=list(results),
    )
