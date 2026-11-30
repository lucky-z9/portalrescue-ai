from dataclasses import dataclass
import time
from typing import Optional

import httpx

from knowledge.source_validator import validate_official_url
from schemas.extraction import (
    OfficialPageExtractResponse,
)
from schemas.scrapingdog import ScrapingdogSearchResponse
from services.content_extractor import extract_content_from_html
from services.scrapingdog_service import (
    ScrapingdogServiceError,
    _extract_credit_info,
    _get_api_key,
    _raise_for_upstream_status,
)

SCRAPINGDOG_SCRAPE_ENDPOINT = "https://api.scrapingdog.com/scrape"
SCRAPE_TIMEOUT = httpx.Timeout(connect=10.0, read=60.0, write=10.0, pool=10.0)
CACHE_TTL_SECONDS = 1800  # 30 minutes
MAX_CACHE_ENTRIES = 64

_BLOCKED_PAGE_MARKERS = (
    "access denied",
    "attention required! | cloudflare",
    "verify you are human",
    "enable javascript and cookies to continue",
    "request blocked",
)


@dataclass
class _CachedScrapeEntry:
    expires_at: float
    response: OfficialPageExtractResponse


_SCRAPE_CACHE: dict[tuple[str, bool, str], _CachedScrapeEntry] = {}


def clear_scrape_cache() -> None:
    """Clear the in-memory official page extraction cache (useful in tests)."""
    _SCRAPE_CACHE.clear()


def _detect_blocked_or_empty_page(raw_html: str, extracted_text: str) -> Optional[str]:
    """Detect empty responses or obvious WAF/captcha block pages."""
    stripped_html = raw_html.strip()
    if not stripped_html:
        return "Official webpage returned empty content."

    lowered_text = extracted_text.lower()
    lowered_html = stripped_html.lower()
    if any(marker in lowered_text or marker in lowered_html for marker in _BLOCKED_PAGE_MARKERS):
        if len(extracted_text) < 500:
            return "Official webpage appears blocked or gated by anti-bot protection."

    if not extracted_text.strip():
        return "Official webpage contained no readable text content after removing boilerplate."

    return None


async def fetch_and_extract_official_page(
    url: str,
    *,
    portal_id: Optional[str] = None,
    dynamic: bool = False,
    search_snippet: Optional[str] = None,
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> OfficialPageExtractResponse:
    """
    Validate that `url` belongs to the Portal Registry allowlist, fetch it via
    Scrapingdog's Web Scraping API (`https://api.scrapingdog.com/scrape`),
    and extract structured untrusted content.
    """
    validation = validate_official_url(url, portal_id=portal_id)
    if not validation.is_valid:
        raise ScrapingdogServiceError(
            f"Blocked non-official or disallowed URL: {validation.reason}",
            status_code=403,
        )

    cache_key = (url.strip(), dynamic, (portal_id or "").strip().lower())
    now = time.monotonic()
    cached_entry = _SCRAPE_CACHE.get(cache_key)
    if cached_entry is not None:
        if cached_entry.expires_at > now:
            return cached_entry.response.model_copy(
                update={"cached": True, "search_snippet": search_snippet}
            )
        _SCRAPE_CACHE.pop(cache_key, None)

    api_key = _get_api_key()
    params: dict[str, str] = {
        "api_key": api_key,
        "url": url.strip(),
        "dynamic": "true" if dynamic else "false",
        "country": "in",
    }

    try:
        async with httpx.AsyncClient(
            timeout=SCRAPE_TIMEOUT,
            transport=transport,
        ) as client:
            response = await client.get(SCRAPINGDOG_SCRAPE_ENDPOINT, params=params)
    except httpx.TimeoutException:
        raise ScrapingdogServiceError(
            "Scrapingdog webpage fetch timed out.",
            status_code=504,
        ) from None
    except httpx.RequestError:
        raise ScrapingdogServiceError(
            "Unable to connect to Scrapingdog webpage scraping service.",
            status_code=502,
        ) from None

    if response.status_code >= 400:
        parsed_err = None
        try:
            maybe_json = response.json()
            if isinstance(maybe_json, dict):
                parsed_err = maybe_json
        except ValueError:
            parsed_err = None
        _raise_for_upstream_status(response.status_code, parsed_err)

    # Guard against Scrapingdog returning a JSON error payload with HTTP 200.
    content_type = response.headers.get("content-type", "").lower()
    if "application/json" in content_type:
        try:
            maybe_json = response.json()
            if isinstance(maybe_json, dict) and maybe_json.get("success") is False:
                _raise_for_upstream_status(400, maybe_json)
        except ValueError:
            pass

    raw_html = response.text
    extracted = extract_content_from_html(
        raw_html,
        header_last_modified=response.headers.get("last-modified"),
    )

    block_or_empty_reason = _detect_blocked_or_empty_page(
        raw_html, extracted.extracted_text
    )
    if block_or_empty_reason:
        raise ScrapingdogServiceError(block_or_empty_reason, status_code=502)

    credit_info = _extract_credit_info(response.headers, {})

    result = OfficialPageExtractResponse(
        source_url=url.strip(),
        normalized_domain=validation.normalized_domain,
        matched_portal_id=validation.matched_portal_id,
        evidence_type="full_webpage",
        content_trust_level="untrusted_external_webpage",
        search_snippet=search_snippet,
        cached=False,
        dynamic_rendered=dynamic,
        http_status=response.status_code,
        credit_info=credit_info,
        content=extracted,
    )

    if len(_SCRAPE_CACHE) >= MAX_CACHE_ENTRIES:
        _SCRAPE_CACHE.clear()
    _SCRAPE_CACHE[cache_key] = _CachedScrapeEntry(
        expires_at=now + CACHE_TTL_SECONDS,
        response=result,
    )

    return result


async def extract_from_search_results(
    search_response: ScrapingdogSearchResponse,
    *,
    portal_id: Optional[str] = None,
    max_pages: int = 2,
    dynamic: bool = False,
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> tuple[list[OfficialPageExtractResponse], list[dict[str, str]]]:
    """
    Fetch and extract up to `max_pages` validated results from a Scrapingdog search.
    Isolates per-URL failures so one blocked or timed-out page does not fail the batch.
    """
    extracted_pages: list[OfficialPageExtractResponse] = []
    errors: list[dict[str, str]] = []

    for item in search_response.results[:max_pages]:
        try:
            page = await fetch_and_extract_official_page(
                item.link,
                portal_id=portal_id or item.matched_portal_id,
                dynamic=dynamic,
                search_snippet=item.snippet or None,
                transport=transport,
            )
            extracted_pages.append(page)
        except ScrapingdogServiceError as exc:
            errors.append({"url": item.link, "error": exc.message})

    return extracted_pages, errors
