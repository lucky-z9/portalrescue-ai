from dataclasses import dataclass
import os
from pathlib import Path
import re
import time
from typing import Any, Literal, Optional
from urllib.parse import parse_qs, urlparse

from dotenv import load_dotenv
import httpx

from knowledge.privacy import redact_sensitive_text
from knowledge.source_validator import validate_official_url
from schemas.scrapingdog import (
    ScrapingdogAiOverview,
    ScrapingdogAiOverviewReference,
    ScrapingdogNewsResponse,
    ScrapingdogNewsResultItem,
    ScrapingdogSearchResponse,
    ScrapingdogSearchResultItem,
)

SCRAPINGDOG_GOOGLE_ENDPOINT = "https://api.scrapingdog.com/google/"
SCRAPINGDOG_GOOGLE_NEWS_ENDPOINT = "https://api.scrapingdog.com/google_news"
SCRAPINGDOG_GOOGLE_AI_OVERVIEW_ENDPOINT = "https://api.scrapingdog.com/google/ai_overview"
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


@dataclass
class _CachedNewsEntry:
    expires_at: float
    response: ScrapingdogNewsResponse


_NEWS_CACHE: dict[tuple[str, str, str], _CachedNewsEntry] = {}


def clear_search_cache() -> None:
    """Clear the in-memory Scrapingdog search and news caches (useful in tests)."""
    _SEARCH_CACHE.clear()
    _NEWS_CACHE.clear()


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
    for env_name in (
        "SCRAPINGDOG_API_KEY",
        "OPENROUTER_API_KEY",
        "GEMINI_API_KEY",
        "GOOGLE_API_KEY",
    ):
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


def _extract_ai_overview_text_blocks(raw_overview: dict[str, Any]) -> list[str]:
    """Recursively flatten Scrapingdog text_blocks / list items into readable lines."""
    lines: list[str] = []

    def _visit(node: Any) -> None:
        if isinstance(node, str):
            text = redact_sensitive_text(" ".join(node.split()))
            if text:
                lines.append(text)
            return
        if isinstance(node, list):
            for entry in node:
                _visit(entry)
            return
        if not isinstance(node, dict):
            return

        for key in ("title", "heading", "snippet", "text", "answer", "summary", "markdown"):
            val = node.get(key)
            if isinstance(val, str) and val.strip():
                cleaned = redact_sensitive_text(" ".join(val.split()))
                if cleaned and cleaned not in lines:
                    lines.append(cleaned)

        for nested_key in ("items", "list", "blocks", "text_blocks", "list_items", "rows"):
            nested = node.get(nested_key)
            if isinstance(nested, list):
                _visit(nested)

    if isinstance(raw_overview.get("text_blocks"), list):
        _visit(raw_overview["text_blocks"])
    else:
        _visit(raw_overview)

    deduped: list[str] = []
    for line in lines:
        if line not in deduped:
            deduped.append(line)
    return deduped


def _parse_ai_overview_payload(
    raw_overview: Any,
    *,
    portal_id: Optional[str],
    source_mode: Literal["inline", "fallback_endpoint"],
) -> Optional[ScrapingdogAiOverview]:
    """Parse AI Overview text and strictly filter references via Official Source Validator."""
    if not isinstance(raw_overview, dict):
        return None

    text_blocks = _extract_ai_overview_text_blocks(raw_overview)
    raw_refs = raw_overview.get("references")
    if not isinstance(raw_refs, list):
        raw_refs = []

    validated_refs: list[ScrapingdogAiOverviewReference] = []
    rejected_refs = 0
    for idx, entry in enumerate(raw_refs):
        if not isinstance(entry, dict):
            rejected_refs += 1
            continue
        link = str(entry.get("link") or entry.get("url") or "").strip()
        if not link:
            rejected_refs += 1
            continue
        validation = validate_official_url(link, portal_id=portal_id)
        if not validation.is_valid:
            rejected_refs += 1
            continue
        title = str(entry.get("title") or validation.normalized_domain or "Official Source").strip()
        raw_index = entry.get("index", idx)
        ref_index = raw_index if isinstance(raw_index, int) else idx
        validated_refs.append(
            ScrapingdogAiOverviewReference(
                title=title,
                link=link,
                snippet=redact_sensitive_text(str(entry.get("snippet") or "").strip()),
                source=str(entry.get("source") or validation.normalized_domain or "").strip() or None,
                matched_portal_id=validation.matched_portal_id,
                normalized_domain=validation.normalized_domain,
                index=ref_index,
            )
        )

    summary_text = "\n".join(text_blocks).strip()
    if not summary_text and not validated_refs:
        return None

    return ScrapingdogAiOverview(
        available=True,
        summary_text=summary_text,
        text_blocks=text_blocks,
        references=validated_refs,
        total_references_count=len(raw_refs),
        rejected_references_count=rejected_refs,
        source_mode=source_mode,
    )


def _extract_ai_overview_fallback_url(raw_overview: dict[str, Any]) -> Optional[str]:
    """Extract target Google fallback URL from inline ai_overview block safely."""
    direct_url = raw_overview.get("url")
    if isinstance(direct_url, str) and direct_url.strip().startswith("https://"):
        return direct_url.strip()

    scrapingdog_link = raw_overview.get("scrapingdog_link")
    if isinstance(scrapingdog_link, str) and scrapingdog_link.strip():
        parsed = urlparse(scrapingdog_link.strip())
        qs = parse_qs(parsed.query)
        target_vals = qs.get("url")
        if target_vals and target_vals[0].strip().startswith("https://"):
            return target_vals[0].strip()
    return None


async def fetch_google_ai_overview(
    fallback_url: str,
    *,
    portal_id: Optional[str] = "nsp",
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> tuple[Optional[ScrapingdogAiOverview], dict[str, str]]:
    """
    Fetch deferred Google AI Overview content from Scrapingdog `/google/ai_overview`
    using the short-lived fallback `url` returned by `/google/`.
    """
    cleaned_url = fallback_url.strip()
    if "scrapingdog.com/google/ai_overview" in cleaned_url:
        extracted = _extract_ai_overview_fallback_url({"scrapingdog_link": cleaned_url})
        if extracted:
            cleaned_url = extracted
    if not cleaned_url.startswith("https://"):
        raise ScrapingdogServiceError(
            "Invalid Google AI Overview fallback URL.",
            status_code=422,
        )

    api_key = _get_api_key()
    params = {
        "api_key": api_key,
        "url": cleaned_url,
    }

    try:
        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT,
            transport=transport,
        ) as client:
            response = await client.get(SCRAPINGDOG_GOOGLE_AI_OVERVIEW_ENDPOINT, params=params)
    except httpx.TimeoutException:
        raise ScrapingdogServiceError(
            "Scrapingdog Google AI Overview request timed out.",
            status_code=504,
        ) from None
    except httpx.RequestError:
        raise ScrapingdogServiceError(
            "Unable to connect to Scrapingdog Google AI Overview service.",
            status_code=502,
        ) from None

    parsed_payload: Any = None
    try:
        parsed_payload = response.json()
    except ValueError:
        if response.status_code >= 400:
            _raise_for_upstream_status(response.status_code, None)
        raise ScrapingdogServiceError(
            "Scrapingdog Google AI Overview returned a non-JSON response.",
            status_code=502,
        ) from None

    if response.status_code >= 400:
        _raise_for_upstream_status(
            response.status_code,
            parsed_payload if isinstance(parsed_payload, dict) else None,
        )

    if not isinstance(parsed_payload, dict):
        raise ScrapingdogServiceError(
            "Unexpected response format from Scrapingdog Google AI Overview.",
            status_code=502,
        )

    if parsed_payload.get("success") is False:
        _raise_for_upstream_status(400, parsed_payload)

    overview_root = parsed_payload.get("ai_overview")
    raw_block = overview_root if isinstance(overview_root, dict) else parsed_payload
    credit_info = _extract_credit_info(response.headers, parsed_payload)
    parsed_overview = _parse_ai_overview_payload(
        raw_block,
        portal_id=portal_id,
        source_mode="fallback_endpoint",
    )
    return parsed_overview, credit_info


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
    use_cache: bool = True,
    use_ai_overview: bool = True,
    transport: Optional[httpx.AsyncBaseTransport] = None,
    ai_overview_transport: Optional[httpx.AsyncBaseTransport] = None,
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
    if use_cache:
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

    ai_overview: Optional[ScrapingdogAiOverview] = None
    raw_overview = parsed_payload.get("ai_overview")
    if use_ai_overview and isinstance(raw_overview, dict):
        inline_overview = _parse_ai_overview_payload(
            raw_overview,
            portal_id=portal_id,
            source_mode="inline",
        )
        if inline_overview is not None and inline_overview.summary_text:
            ai_overview = inline_overview
        else:
            fallback_url = _extract_ai_overview_fallback_url(raw_overview)
            if fallback_url:
                try:
                    fetched_overview, overview_credits = await fetch_google_ai_overview(
                        fallback_url,
                        portal_id=portal_id,
                        transport=ai_overview_transport or transport,
                    )
                    if overview_credits:
                        credit_info.update(overview_credits)
                    if fetched_overview is not None:
                        ai_overview = fetched_overview
                except ScrapingdogServiceError:
                    # Keep validated inline references or organic results even if short-lived AI Overview fallback fails.
                    if inline_overview is not None:
                        ai_overview = inline_overview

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
        ai_overview=ai_overview,
    )

    if len(_SEARCH_CACHE) >= MAX_CACHE_ENTRIES:
        _SEARCH_CACHE.clear()
    _SEARCH_CACHE[cache_key] = _CachedSearchEntry(
        expires_at=now + CACHE_TTL_SECONDS,
        response=result,
    )

    return result


def _validate_public_http_url(raw_url: str) -> tuple[bool, Optional[str]]:
    """
    Ensure external news URLs use http/https with valid ASCII hostname, no embedded userinfo,
    no IP literal, and reject lookalike/spoofed domains matching official portal names.
    """
    from urllib.parse import urlparse
    import ipaddress
    from knowledge.portal_registry import PORTAL_REGISTRY

    raw = (raw_url or "").strip()
    if not raw:
        return (False, None)
    try:
        parsed = urlparse(raw)
    except ValueError:
        return (False, None)

    if parsed.scheme.lower() not in ("https", "http"):
        return (False, None)
    if parsed.username or parsed.password or "@" in parsed.netloc:
        return (False, None)

    hostname = (parsed.hostname or "").strip().lower().rstrip(".")
    if not hostname or not hostname.isascii() or "xn--" in hostname:
        return (False, None)
    try:
        ipaddress.ip_address(hostname.strip("[]"))
        return (False, None)
    except ValueError:
        pass

    # Reject deceptive lookalike domains containing gov.in as a subdomain prefix or fake suffix
    # (e.g. scholarships.gov.in.evil.com, fakescholarships.gov.in, scholarships-gov.in)
    for portal in PORTAL_REGISTRY:
        for trusted in portal.trusted_domains:
            trusted_lower = trusted.lower()
            is_exact_or_sub = hostname == trusted_lower or hostname.endswith(f".{trusted_lower}")
            if is_exact_or_sub:
                continue
            trusted_stem = trusted_lower.split(".")[0]
            if f"{trusted_lower}." in hostname or (
                len(trusted_stem) >= 4
                and trusted_stem in hostname
                and (
                    hostname.endswith(".gov.in")
                    or f"{trusted_stem}-gov" in hostname
                    or f"fake{trusted_stem}" in hostname
                )
            ):
                return (False, None)

    return (True, hostname)


def _normalize_news_source_name(raw_source: Any) -> Optional[str]:
    if isinstance(raw_source, dict):
        name = raw_source.get("name") or raw_source.get("title")
        return str(name).strip() if name else None
    if isinstance(raw_source, str) and raw_source.strip():
        return raw_source.strip()
    return None


def _normalize_news_authors(raw_authors: Any) -> list[str]:
    if isinstance(raw_authors, list):
        return [str(a).strip() for a in raw_authors if str(a).strip()]
    if isinstance(raw_authors, str) and raw_authors.strip():
        return [raw_authors.strip()]
    return []


async def search_google_news(
    query: str,
    *,
    country: str = "in",
    language: str = "en",
    use_cache: bool = True,
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> ScrapingdogNewsResponse:
    """
    Execute a Scrapingdog Google News API v2 request (`/google_news/v2`),
    safely parse `news_results`, validate URLs, and cache results for 30 minutes.
    """
    sanitized_query = redact_sensitive_text(query.strip())
    if not sanitized_query:
        raise ScrapingdogServiceError("News query must not be empty.", status_code=422)

    cache_key = (sanitized_query, country, language)
    now = time.monotonic()
    if use_cache:
        cached_entry = _NEWS_CACHE.get(cache_key)
        if cached_entry is not None:
            if cached_entry.expires_at > now:
                return cached_entry.response.model_copy(update={"cached": True})
            _NEWS_CACHE.pop(cache_key, None)

    api_key = _get_api_key()
    params: dict[str, str] = {
        "api_key": api_key,
        "query": sanitized_query,
        "country": country,
        "language": language,
    }

    try:
        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT,
            transport=transport,
        ) as client:
            response = await client.get(SCRAPINGDOG_GOOGLE_NEWS_ENDPOINT, params=params)
    except httpx.TimeoutException:
        raise ScrapingdogServiceError(
            "Scrapingdog Google News request timed out.",
            status_code=504,
        ) from None
    except httpx.RequestError:
        raise ScrapingdogServiceError(
            "Unable to connect to Scrapingdog Google News service.",
            status_code=502,
        ) from None

    parsed_payload: Any = None
    try:
        parsed_payload = response.json()
    except ValueError:
        if response.status_code >= 400:
            _raise_for_upstream_status(response.status_code, None)
        raise ScrapingdogServiceError(
            "Scrapingdog Google News returned a non-JSON response.",
            status_code=502,
        ) from None

    if response.status_code >= 400:
        _raise_for_upstream_status(
            response.status_code,
            parsed_payload if isinstance(parsed_payload, dict) else None,
        )

    if not isinstance(parsed_payload, dict):
        raise ScrapingdogServiceError(
            "Unexpected response format from Scrapingdog Google News: expected JSON object.",
            status_code=502,
        )

    if parsed_payload.get("success") is False:
        _raise_for_upstream_status(400, parsed_payload)

    raw_news = parsed_payload.get("news_results")
    if raw_news is None:
        raw_news = []
    if not isinstance(raw_news, list):
        raise ScrapingdogServiceError(
            "Unexpected response format from Scrapingdog Google News: 'news_results' must be a list.",
            status_code=502,
        )

    parsed_items: list[ScrapingdogNewsResultItem] = []
    rejected_count = 0
    for idx, entry in enumerate(raw_news, start=1):
        if not isinstance(entry, dict):
            rejected_count += 1
            continue

        title = str(entry.get("title") or "").strip()
        link = str(entry.get("link") or entry.get("url") or "").strip()
        if not title or not link:
            rejected_count += 1
            continue

        is_safe_url, norm_domain = _validate_public_http_url(link)
        if not is_safe_url:
            rejected_count += 1
            continue

        raw_thumb = (
            entry.get("thumbnail")
            or entry.get("thumbnail_small")
            or entry.get("imgSrc")
        )
        thumb_url: Optional[str] = None
        if isinstance(raw_thumb, str) and raw_thumb.strip().startswith(("https://", "http://")):
            thumb_url = raw_thumb.strip()

        raw_rank = entry.get("rank", entry.get("position"))
        rank = (
            raw_rank
            if isinstance(raw_rank, int)
            else int(raw_rank)
            if isinstance(raw_rank, str) and raw_rank.isdigit()
            else idx
        )

        raw_date = (
            entry.get("date")
            or entry.get("iso_date")
            or entry.get("lastUpdated")
        )
        date_val = str(raw_date).strip() if raw_date else None

        parsed_items.append(
            ScrapingdogNewsResultItem(
                title=title,
                link=link,
                source=_normalize_news_source_name(entry.get("source")),
                authors=_normalize_news_authors(entry.get("authors")),
                date=date_val,
                snippet=str(entry.get("snippet") or "").strip(),
                thumbnail=thumb_url,
                rank=rank,
                normalized_domain=norm_domain,
            )
        )

    credit_info = _extract_credit_info(response.headers, parsed_payload)
    result = ScrapingdogNewsResponse(
        query=sanitized_query,
        country=country,
        language=language,
        cached=False,
        http_status=response.status_code,
        total_count=len(raw_news),
        rejected_count=rejected_count,
        credit_info=credit_info,
        news_results=parsed_items,
    )

    if use_cache:
        if len(_NEWS_CACHE) >= MAX_CACHE_ENTRIES:
            _NEWS_CACHE.clear()
        _NEWS_CACHE[cache_key] = _CachedNewsEntry(
            expires_at=now + CACHE_TTL_SECONDS,
            response=result,
        )

    return result
