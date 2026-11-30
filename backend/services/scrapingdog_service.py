from dataclasses import dataclass
import os
from pathlib import Path
import re
import time
from typing import Any, Optional

from dotenv import load_dotenv
import httpx

from knowledge.privacy import redact_sensitive_text
from knowledge.source_validator import validate_official_url
from schemas.scrapingdog import (
    ScrapingdogSearchResponse,
    ScrapingdogSearchResultItem,
)

SCRAPINGDOG_GOOGLE_ENDPOINT = "https://api.scrapingdog.com/google/"
BACKEND_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"

REQUEST_TIMEOUT = httpx.Timeout(connect=10.0, read=60.0, write=10.0, pool=10.0)
CACHE_TTL_SECONDS = 1800  # 30 minutes to conserve API credits
MAX_CACHE_ENTRIES = 128


class ScrapingdogServiceError(Exception):
    """Sanitized service exception that never leaks API keys or full request URLs."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass
class _CachedSearchEntry:
    expires_at: float
    response: ScrapingdogSearchResponse


_SEARCH_CACHE: dict[tuple[str, str, str, str, str, int, bool, bool], _CachedSearchEntry] = {}


def clear_search_cache() -> None:
    """Clear the in-memory Scrapingdog search cache (useful in tests)."""
    _SEARCH_CACHE.clear()


def _clean_secret_value(raw: Optional[str]) -> str:
    """Strip surrounding whitespace and accidental quotation marks."""
    value = (raw or "").strip()
    if len(value) >= 2 and (
        (value.startswith('"') and value.endswith('"'))
        or (value.startswith("'") and value.endswith("'"))
    ):
        value = value[1:-1].strip()
    return value


def _sanitize_error_detail(raw_text: str) -> str:
    """Redact API keys and key= query parameters from any upstream text."""
    sanitized = (raw_text or "").strip()
    for env_name in ("SCRAPINGDOG_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"):
        val = _clean_secret_value(os.getenv(env_name))
        if val and len(val) >= 6:
            sanitized = sanitized.replace(val, "[REDACTED_KEY]")
    sanitized = re.sub(
        r"(?i)\b(api_key|apikey|key|token|secret)\s*=\s*([^\s,;'\"]+)",
        r"\1=[REDACTED_KEY]",
        sanitized,
    )
    return redact_sensitive_text(sanitized)


def _get_api_key() -> str:
    """Load SCRAPINGDOG_API_KEY from environment or backend/.env without logging it."""
    key = _clean_secret_value(os.getenv("SCRAPINGDOG_API_KEY"))
    if not key and BACKEND_ENV_PATH.exists():
        load_dotenv(dotenv_path=BACKEND_ENV_PATH, override=False)
        key = _clean_secret_value(os.getenv("SCRAPINGDOG_API_KEY"))
    if not key:
        raise ScrapingdogServiceError(
            "SCRAPINGDOG_API_KEY is not configured in backend/.env.",
            status_code=503,
        )
    return key


def _extract_credit_info(
    headers: httpx.Headers,
    payload: dict[str, Any],
) -> dict[str, str]:
    """Extract non-sensitive credit metadata if Scrapingdog includes it in headers or JSON."""
    info: dict[str, str] = {}
    for header_name in (
        "x-credits-used",
        "x-credits-remaining",
        "x-credit-cost",
        "x-ratelimit-remaining",
    ):
        value = headers.get(header_name)
        if value is not None:
            info[header_name] = str(value)

    for json_key in ("credits_used", "credits_remaining", "remaining_credits"):
        if json_key in payload and payload[json_key] is not None:
            info[json_key] = str(payload[json_key])

    meta = payload.get("meta")
    if isinstance(meta, dict):
        for json_key in ("credits_used", "credits_remaining", "remaining_credits"):
            if json_key in meta and meta[json_key] is not None:
                info[json_key] = str(meta[json_key])

    return info


def _parse_organic_results(
    raw_results: list[Any],
    portal_id: Optional[str],
) -> tuple[list[ScrapingdogSearchResultItem], int]:
    """Normalize Scrapingdog organic_results and filter through Official Source Validator."""
    validated: list[ScrapingdogSearchResultItem] = []
    rejected_count = 0

    for idx, item in enumerate(raw_results, start=1):
        if not isinstance(item, dict):
            rejected_count += 1
            continue

        title = str(item.get("title") or "").strip()
        link = str(item.get("link") or item.get("url") or "").strip()
        snippet = str(item.get("snippet") or item.get("description") or "").strip()
        raw_source = item.get("source") or item.get("displayed_link")
        source = str(raw_source).strip() if raw_source else None

        raw_rank = item.get("rank", item.get("position"))
        rank: Optional[int]
        if isinstance(raw_rank, int):
            rank = raw_rank
        elif isinstance(raw_rank, str) and raw_rank.isdigit():
            rank = int(raw_rank)
        else:
            rank = idx

        if not link:
            rejected_count += 1
            continue

        validation = validate_official_url(link, portal_id=portal_id)
        if not validation.is_valid:
            rejected_count += 1
            continue

        validated.append(
            ScrapingdogSearchResultItem(
                title=title or validation.normalized_domain or "Official result",
                link=link,
                snippet=snippet,
                source=source,
                rank=rank,
                matched_portal_id=validation.matched_portal_id,
                normalized_domain=validation.normalized_domain,
            )
        )

    return validated, rejected_count


def _raise_for_upstream_status(status_code: int, payload: Optional[dict[str, Any]]) -> None:
    """Map Scrapingdog HTTP failure codes to clear, sanitized error messages."""
    detail = ""
    if isinstance(payload, dict):
        raw_msg = payload.get("message") or payload.get("error")
        if isinstance(raw_msg, str):
            detail = _sanitize_error_detail(raw_msg)
    detail_suffix = f" ({detail[:180]})" if detail else ""

    if status_code == 401:
        raise ScrapingdogServiceError(
            f"Scrapingdog API authentication failed (HTTP 401): invalid or missing API key{detail_suffix}.",
            status_code=401,
        )
    if status_code == 403:
        raise ScrapingdogServiceError(
            f"Scrapingdog access denied (HTTP 403): account or plan restriction{detail_suffix}.",
            status_code=403,
        )
    if status_code in (402, 429) or "limit" in detail.lower() or "credit" in detail.lower():
        raise ScrapingdogServiceError(
            f"Scrapingdog rate limit or credit restriction (HTTP {status_code}){detail_suffix}.",
            status_code=429,
        )
    if status_code >= 500:
        raise ScrapingdogServiceError(
            f"Scrapingdog upstream service error (HTTP {status_code}){detail_suffix}.",
            status_code=502,
        )
    raise ScrapingdogServiceError(
        f"Scrapingdog request failed (HTTP {status_code}){detail_suffix}.",
        status_code=502,
    )


async def search_google(
    query: str,
    *,
    portal_id: Optional[str] = "nsp",
    country: str = "in",
    domain: str = "google.co.in",
    language: str = "en",
    page: int = 0,
    advance_search: bool = False,
    deep_scrape: bool = False,
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> ScrapingdogSearchResponse:
    """
    Execute a standard Scrapingdog Google Search request, validate retrieved URLs
    against the Portal Registry, and cache repeated identical queries.
    """
    sanitized_query = redact_sensitive_text(query.strip())
    if not sanitized_query:
        raise ScrapingdogServiceError("Search query must not be empty.", status_code=422)

    cache_key = (
        sanitized_query,
        (portal_id or "").strip().lower(),
        country,
        domain,
        language,
        page,
        advance_search,
        deep_scrape,
    )

    now = time.monotonic()
    cached_entry = _SEARCH_CACHE.get(cache_key)
    if cached_entry is not None:
        if cached_entry.expires_at > now:
            return cached_entry.response.model_copy(update={"cached": True})
        _SEARCH_CACHE.pop(cache_key, None)

    api_key = _get_api_key()
    params: dict[str, str | int] = {
        "api_key": api_key,
        "query": sanitized_query,
        "country": country,
        "domain": domain,
        "language": language,
        "page": page,
        "advance_search": "true" if advance_search else "false",
        "deep_scrape": "true" if deep_scrape else "false",
    }

    try:
        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT,
            transport=transport,
        ) as client:
            response = await client.get(SCRAPINGDOG_GOOGLE_ENDPOINT, params=params)
    except httpx.TimeoutException:
        # Never expose exception string because httpx may embed request URL with api_key.
        raise ScrapingdogServiceError(
            "Scrapingdog search request timed out.",
            status_code=504,
        ) from None
    except httpx.RequestError:
        raise ScrapingdogServiceError(
            "Unable to connect to Scrapingdog search service.",
            status_code=502,
        ) from None

    parsed_payload: Any = None
    try:
        parsed_payload = response.json()
    except ValueError:
        if response.status_code >= 400:
            _raise_for_upstream_status(response.status_code, None)
        raise ScrapingdogServiceError(
            "Scrapingdog returned a non-JSON response.",
            status_code=502,
        ) from None

    if response.status_code >= 400:
        _raise_for_upstream_status(
            response.status_code,
            parsed_payload if isinstance(parsed_payload, dict) else None,
        )

    if not isinstance(parsed_payload, dict):
        raise ScrapingdogServiceError(
            "Unexpected response format from Scrapingdog: expected JSON object.",
            status_code=502,
        )

    if parsed_payload.get("success") is False:
        _raise_for_upstream_status(400, parsed_payload)

    raw_organic = parsed_payload.get("organic_results")
    if raw_organic is None:
        raw_organic = []
    if not isinstance(raw_organic, list):
        raise ScrapingdogServiceError(
            "Unexpected response format from Scrapingdog: 'organic_results' must be a list.",
            status_code=502,
        )

    validated_results, rejected_count = _parse_organic_results(
        raw_organic,
        portal_id=portal_id,
    )
    credit_info = _extract_credit_info(response.headers, parsed_payload)

    result = ScrapingdogSearchResponse(
        query=sanitized_query,
        country=country,
        domain=domain,
        language=language,
        page=page,
        advance_search=advance_search,
        deep_scrape=deep_scrape,
        cached=False,
        http_status=response.status_code,
        total_organic_count=len(raw_organic),
        validated_count=len(validated_results),
        rejected_count=rejected_count,
        credit_info=credit_info,
        results=validated_results,
    )

    if len(_SEARCH_CACHE) >= MAX_CACHE_ENTRIES:
        _SEARCH_CACHE.clear()
    _SEARCH_CACHE[cache_key] = _CachedSearchEntry(
        expires_at=now + CACHE_TTL_SECONDS,
        response=result,
    )

    return result
