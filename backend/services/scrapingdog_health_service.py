from datetime import datetime, timezone
import re
import time
from typing import Any, Optional

import httpx

from knowledge.source_validator import validate_official_url
from schemas.portal_health import PortalScraperCheckResult, ScraperHealthStatus
from services.content_extractor import extract_content_from_html
from services.scrapingdog_service import (
    ScrapingdogServiceError,
    _get_api_key,
    _sanitize_error_detail,
)

SCRAPINGDOG_GENERAL_SCRAPER_ENDPOINT = "https://api.scrapingdog.com/scrape"
SCRAPER_HEALTH_TIMEOUT = httpx.Timeout(connect=8.0, read=25.0, write=8.0, pool=8.0)

_CAPTCHA_MARKERS = (
    "g-recaptcha",
    "hcaptcha",
    "cf-turnstile",
    "verify you are human",
    "are you a human",
    "complete the captcha",
    "captcha-delivery",
)

_CHALLENGE_MARKERS = (
    "checking your browser",
    "just a moment...",
    "attention required! | cloudflare",
    "enable javascript and cookies to continue",
    "ddos-guard",
    "_cf_chl_",
)

_BLOCKED_MARKERS = (
    "access denied",
    "request blocked",
    "you don't have permission to access",
    "forbidden",
    "web application firewall",
)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _try_json_dict(response: httpx.Response) -> Optional[dict[str, Any]]:
    try:
        parsed = response.json()
        return parsed if isinstance(parsed, dict) else None
    except ValueError:
        return None


def _extract_reliable_origin_status(
    response: httpx.Response,
    payload: Optional[dict[str, Any]],
) -> Optional[int]:
    """
    Extract an origin HTTP status ONLY if explicitly and reliably supplied
    in metadata (e.g. `x-origin-status` header or `origin_status` JSON field).
    Never assumes Scrapingdog HTTP 200 equals origin HTTP 200.
    """
    raw_header = response.headers.get("x-origin-status") or response.headers.get("x-target-status")
    if raw_header and raw_header.strip().isdigit():
        code = int(raw_header.strip())
        if 100 <= code <= 599:
            return code
    if isinstance(payload, dict):
        for key in ("origin_status", "target_status", "original_status"):
            val = payload.get(key)
            if isinstance(val, int) and 100 <= val <= 599:
                return val
            if isinstance(val, str) and val.strip().isdigit():
                code = int(val.strip())
                if 100 <= code <= 599:
                    return code
    return None


def inspect_scraped_html(
    raw_html: str,
) -> tuple[ScraperHealthStatus, bool, Optional[str], str]:
    """
    Inspect HTML returned by Scrapingdog General Scraper to classify usable content
    vs empty HTML, CAPTCHA, browser challenge, or blocked response.
    Returns `(status, usable_content, title, detail)`.
    """
    stripped = (raw_html or "").strip()
    if not stripped:
        return "empty_html", False, None, "Scrapingdog returned empty HTML."

    lowered_html = stripped.lower()
    extracted = extract_content_from_html(stripped)
    text_body = extracted.extracted_text.strip()
    lowered_text = text_body.lower()
    combined_len = len(text_body)

    if any(m in lowered_html or m in lowered_text for m in _CAPTCHA_MARKERS) and combined_len < 600:
        return "captcha", False, extracted.title, "CAPTCHA page detected in scraped response."

    if any(m in lowered_html or m in lowered_text for m in _CHALLENGE_MARKERS) and combined_len < 600:
        return "challenge", False, extracted.title, "Browser verification challenge detected."

    if any(m in lowered_html or m in lowered_text for m in _BLOCKED_MARKERS) and combined_len < 500:
        return "blocked", False, extracted.title, "Origin blocked scraped request (access denied)."

    # Check meaningful readable content or substantive structural HTML text (e.g. ASP.NET headings/links)
    text_without_tags = re.sub(r"<[^>]+>", " ", re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", stripped))
    visible_chars = len(" ".join(text_without_tags.split()))
    if combined_len >= 20 or (visible_chars >= 120 and ("<title" in lowered_html or "<body" in lowered_html)):
        return (
            "success",
            True,
            extracted.title,
            "Scraping succeeded; usable HTML retrieved.",
        )

    return "empty_html", False, extracted.title, "No usable webpage content retrieved."


def _classify_scrapingdog_http_failure(
    status_code: int,
    payload: Optional[dict[str, Any]],
) -> tuple[ScraperHealthStatus, str]:
    raw_msg = ""
    if isinstance(payload, dict):
        msg_val = payload.get("message") or payload.get("error")
        if isinstance(msg_val, str):
            raw_msg = _sanitize_error_detail(msg_val)
    msg_lower = raw_msg.lower()

    if status_code == 401:
        return "auth_failed", "Scrapingdog authentication failed (invalid or missing API key)."
    if status_code == 403:
        return "failed", "Scrapingdog account or plan restriction."
    if status_code in (402, 429) or "rate limit" in msg_lower or "credit" in msg_lower:
        return "rate_limited", "Scrapingdog rate limit or credit restriction."
    if "ssl_certificate_invalid" in msg_lower or "certificate chain is incomplete" in msg_lower:
        return "failed", "Scrapingdog TLS verification failed for origin certificate chain."
    if status_code >= 500:
        return "failed", f"Scrapingdog upstream error (HTTP {status_code})."
    suffix = f": {raw_msg[:120]}" if raw_msg else ""
    return "failed", f"Scrapingdog scraping failed (HTTP {status_code}{suffix})."


async def check_portal_via_scrapingdog(
    url: str,
    *,
    portal_id: str,
    api_key: Optional[str] = None,
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> PortalScraperCheckResult:
    """
    Verify one canonical official portal URL via Scrapingdog General Scraper (`/scrape`)
    using a single low-cost static request (`dynamic=false`).
    Never exposes SCRAPINGDOG_API_KEY and never conflates Scrapingdog HTTP 200 with origin HTTP 200.
    """
    checked_at = _utc_now_iso()
    started = time.perf_counter()

    _PORTAL_ID_ALIASES = {"incometax": "income_tax"}
    registry_portal_id = _PORTAL_ID_ALIASES.get(portal_id, portal_id)
    validation = validate_official_url(url, portal_id=registry_portal_id)
    if not validation.is_valid:
        return PortalScraperCheckResult(
            status="failed",
            usable_content=False,
            checked_at=checked_at,
            detail="Disallowed non-official portal URL.",
        )

    resolved_key = api_key
    if resolved_key is None:
        try:
            resolved_key = _get_api_key()
        except ScrapingdogServiceError:
            return PortalScraperCheckResult(
                status="not_configured",
                usable_content=False,
                checked_at=checked_at,
                detail="Scrapingdog API key is not configured.",
            )

    params = {
        "api_key": resolved_key,
        "url": url,
        "dynamic": "false",
        "country": "in",
    }

    try:
        async with httpx.AsyncClient(
            timeout=SCRAPER_HEALTH_TIMEOUT,
            transport=transport,
        ) as client:
            response = await client.get(SCRAPINGDOG_GENERAL_SCRAPER_ENDPOINT, params=params)
    except httpx.TimeoutException:
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        return PortalScraperCheckResult(
            status="timed_out",
            usable_content=False,
            response_time_ms=elapsed_ms,
            checked_at=checked_at,
            detail="Scrapingdog request timed out.",
        )
    except httpx.RequestError:
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        return PortalScraperCheckResult(
            status="failed",
            usable_content=False,
            response_time_ms=elapsed_ms,
            checked_at=checked_at,
            detail="Unable to reach Scrapingdog scraper service.",
        )

    elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
    parsed_json = _try_json_dict(response)
    origin_status = _extract_reliable_origin_status(response, parsed_json)

    if response.status_code >= 400:
        fail_status, fail_detail = _classify_scrapingdog_http_failure(
            response.status_code, parsed_json
        )
        return PortalScraperCheckResult(
            status=fail_status,
            usable_content=False,
            origin_http_status=origin_status,
            response_time_ms=elapsed_ms,
            checked_at=checked_at,
            detail=fail_detail,
        )

    content_type = response.headers.get("content-type", "").lower()
    if "application/json" in content_type and isinstance(parsed_json, dict) and parsed_json.get("success") is False:
        fail_status, fail_detail = _classify_scrapingdog_http_failure(400, parsed_json)
        return PortalScraperCheckResult(
            status=fail_status,
            usable_content=False,
            origin_http_status=origin_status,
            response_time_ms=elapsed_ms,
            checked_at=checked_at,
            detail=fail_detail,
        )

    if origin_status is not None and 500 <= origin_status <= 599:
        return PortalScraperCheckResult(
            status="failed",
            usable_content=False,
            origin_http_status=origin_status,
            content_length=len(response.text),
            response_time_ms=elapsed_ms,
            checked_at=checked_at,
            detail=f"Origin returned HTTP {origin_status} via scraper.",
        )

    raw_html = response.text
    sc_status, usable, title, sc_detail = inspect_scraped_html(raw_html)
    return PortalScraperCheckResult(
        status=sc_status,
        usable_content=usable,
        origin_http_status=origin_status,
        content_length=len(raw_html),
        title=title,
        response_time_ms=elapsed_ms,
        checked_at=checked_at,
        detail=sc_detail,
    )
