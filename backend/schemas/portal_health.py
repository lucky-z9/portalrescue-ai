from typing import Literal, Optional

from pydantic import BaseModel

PortalHealthStatus = Literal[
    "reachable",
    "responding_with_error",
    "unable_to_verify",
    "timed_out",
    "unreachable",
    "not_checked",
]

ScraperHealthStatus = Literal[
    "success",
    "blocked",
    "challenge",
    "captcha",
    "empty_html",
    "auth_failed",
    "rate_limited",
    "timed_out",
    "failed",
    "not_configured",
]


class PortalDirectCheckResult(BaseModel):
    """Independent direct HTTPX HEAD/GET probe result."""

    status: PortalHealthStatus
    http_status: Optional[int] = None
    response_time_ms: Optional[int] = None
    checked_at: str
    detail: str


class PortalScraperCheckResult(BaseModel):
    """
    Independent Scrapingdog General Scraper check result (`/scrape`, dynamic=false).
    Never conflates Scrapingdog HTTP 200 with origin HTTP 200.
    """

    status: ScraperHealthStatus
    usable_content: bool = False
    origin_http_status: Optional[int] = None
    content_length: int = 0
    title: Optional[str] = None
    response_time_ms: Optional[int] = None
    checked_at: str
    detail: str


class PortalHealthOverallSummary(BaseModel):
    """Aggregated status counts across all monitored portals."""

    total_portals: int
    reachable_count: int = 0
    responding_with_error_count: int = 0
    unable_to_verify_count: int = 0
    timed_out_count: int = 0
    unreachable_count: int = 0
    direct_reachable_count: int = 0
    scraper_usable_count: int = 0


class PortalHealthItem(BaseModel):
    """Combined reachability result for a single predefined official portal."""

    id: str
    name: str
    url: str
    domain: str
    http_status: Optional[int] = None
    status: PortalHealthStatus
    checked_at: Optional[str] = None
    response_time_ms: Optional[int] = None
    detail: str
    direct_check: Optional[PortalDirectCheckResult] = None
    scraper_check: Optional[PortalScraperCheckResult] = None


class PortalHealthResponse(BaseModel):
    """Response payload for GET /api/portal-health."""

    checked_at: str
    cached: bool = False
    note: str
    overall_summary: Optional[PortalHealthOverallSummary] = None
    portals: list[PortalHealthItem]
