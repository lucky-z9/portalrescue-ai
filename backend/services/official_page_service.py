from dataclasses import dataclass
import ssl
import time
from typing import Any, Optional

import httpx
import truststore

from knowledge.source_validator import validate_official_url
from schemas.extraction import (
    OfficialPageExtractResponse,
)
from schemas.scrapingdog import ScrapingdogSearchResponse
from services.content_extractor import (
    detect_js_shell_html,
    extract_content_from_html,
)
from services.scrapingdog_service import (
    ScrapingdogServiceError,
    _extract_credit_info,
    _get_api_key,
    _raise_for_upstream_status,
)

SCRAPINGDOG_SCRAPE_ENDPOINT = "https://api.scrapingdog.com/scrape"
SCRAPE_TIMEOUT = httpx.Timeout(connect=10.0, read=60.0, write=10.0, pool=10.0)
DIRECT_TLS_TIMEOUT = httpx.Timeout(connect=10.0, read=25.0, write=10.0, pool=10.0)
CACHE_TTL_SECONDS = 1800  # 30 minutes
MAX_CACHE_ENTRIES = 64

_DIRECT_BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-IN,en;q=0.9,hi;q=0.8",
}

_BLOCKED_PAGE_MARKERS = (
    "access denied",
    "attention required! | cloudflare",
    "verify you are human",
    "enable javascript and cookies to continue",
    "request blocked",
)

_TLS_CHAIN_ERROR_MARKERS = (
    "ssl_certificate_invalid",
    "certificate chain is incomplete",
    "unable to verify the first certificate",
    "certificate_verify_failed",
)

_TRANSIENT_SCRAPE_MARKERS = (
    "please try again",
    "something went wrong",
    "temporarily unavailable",
)


@dataclass
class _CachedScrapeEntry:
    expires_at: float
    response: OfficialPageExtractResponse


_SCRAPE_CACHE: dict[tuple[str, bool, str], _CachedScrapeEntry] = {}


def clear_scrape_cache() -> None:
    """Clear the in-memory official page extraction cache (useful in tests)."""
    _SCRAPE_CACHE.clear()


def _create_strict_os_ssl_context() -> ssl.SSLContext:
    """
    Create a strictly verified SSL context using the OS native trust store
    (supporting valid AIA intermediate chains like pmkisan.gov.in without ever bypassing SSL verification).
    """
    return truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)  # type: ignore[return-value]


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


def _try_parse_json_dict(response: httpx.Response) -> Optional[dict[str, Any]]:
    try:
        parsed = response.json()
        return parsed if isinstance(parsed, dict) else None
    except ValueError:
        return None


def _is_tls_chain_error_payload(parsed_json: Optional[dict[str, Any]], raw_text: str) -> bool:
    combined = f"{parsed_json or ''} {raw_text}".lower()
    return any(marker in combined for marker in _TLS_CHAIN_ERROR_MARKERS)


def _is_transient_scrape_failure(
    status_code: int,
    parsed_json: Optional[dict[str, Any]],
    raw_text: str,
) -> bool:
    if _is_tls_chain_error_payload(parsed_json, raw_text):
        return False
    if status_code >= 500 or status_code == 408:
        return True
    if status_code == 400:
        combined = f"{parsed_json or ''} {raw_text}".lower()
        return any(marker in combined for marker in _TRANSIENT_SCRAPE_MARKERS)
    return False


async def _request_via_scrapingdog_once(
    url: str,
    *,
    api_key: str,
    dynamic: bool,
    transport: Optional[httpx.AsyncBaseTransport],
) -> httpx.Response:
    params: dict[str, str] = {
        "api_key": api_key,
        "url": url,
        "dynamic": "true" if dynamic else "false",
        "country": "in",
    }
    try:
        async with httpx.AsyncClient(
            timeout=SCRAPE_TIMEOUT,
            transport=transport,
        ) as client:
            return await client.get(SCRAPINGDOG_SCRAPE_ENDPOINT, params=params)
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


async def _fetch_official_direct_verified_tls(
    url: str,
    *,
    portal_id: Optional[str],
    transport: Optional[httpx.AsyncBaseTransport] = None,
) -> httpx.Response:
    """
    Strictly verified direct HTTPS GET fallback used ONLY when Scrapingdog's proxy
    rejects an allowlisted .gov.in portal due to an incomplete intermediate CA chain.
    Never disables TLS verification and re-validates redirect target domains.
    """
    ssl_ctx = _create_strict_os_ssl_context() if transport is None else True
    try:
        async with httpx.AsyncClient(
            timeout=DIRECT_TLS_TIMEOUT,
            verify=ssl_ctx,
            follow_redirects=True,
            headers=_DIRECT_BROWSER_HEADERS,
            transport=transport,
        ) as client:
            resp = await client.get(url)
    except httpx.TimeoutException:
        raise ScrapingdogServiceError(
            "Official portal webpage request timed out.",
            status_code=504,
        ) from None
    except httpx.RequestError:
        raise ScrapingdogServiceError(
            "Unable to establish a verified HTTPS connection to the official portal.",
            status_code=502,
        ) from None

    final_url = str(resp.url) if getattr(resp, "url", None) else url
    final_validation = validate_official_url(final_url, portal_id=portal_id)
    if not final_validation.is_valid:
        raise ScrapingdogServiceError(
            f"Official portal redirected to a disallowed URL: {final_validation.reason}",
            status_code=403,
        )

    if resp.status_code >= 400:
        raise ScrapingdogServiceError(
            f"Official portal returned HTTP {resp.status_code}.",
            status_code=502,
        )
    return resp


async def fetch_and_extract_official_page(
    url: str,
    *,
    portal_id: Optional[str] = None,
    dynamic: bool = False,
    search_snippet: Optional[str] = None,
    transport: Optional[httpx.AsyncBaseTransport] = None,
    direct_tls_transport: Optional[httpx.AsyncBaseTransport] = None,
) -> OfficialPageExtractResponse:
    """
    Validate that `url` belongs to the Portal Registry allowlist, fetch it via
    Scrapingdog's Web Scraping API (`https://api.scrapingdog.com/scrape`) with bounded
    retries, and extract structured untrusted content.
    """
    clean_url = url.strip()
    validation = validate_official_url(clean_url, portal_id=portal_id)
    if not validation.is_valid:
        raise ScrapingdogServiceError(
            f"Blocked non-official or disallowed URL: {validation.reason}",
            status_code=403,
        )

    cache_key = (clean_url, dynamic, (portal_id or "").strip().lower())
    now = time.monotonic()
    cached_entry = _SCRAPE_CACHE.get(cache_key)
    if cached_entry is not None:
        if cached_entry.expires_at > now:
            return cached_entry.response.model_copy(
                update={"cached": True, "search_snippet": search_snippet}
            )
        _SCRAPE_CACHE.pop(cache_key, None)

    api_key = _get_api_key()
    effective_dynamic = dynamic
    response: Optional[httpx.Response] = None

    # Attempt 1 via Scrapingdog /scrape (plus at most 1 bounded retry for transient failures).
    for attempt in range(2):
        try:
            candidate = await _request_via_scrapingdog_once(
                clean_url,
                api_key=api_key,
                dynamic=effective_dynamic,
                transport=transport,
            )
        except ScrapingdogServiceError as exc:
            if attempt == 0 and exc.status_code in (502, 504):
                continue
            raise

        parsed_json = _try_parse_json_dict(candidate)

        # If Scrapingdog fails due to an incomplete intermediate CA chain on an allowlisted portal,
        # use strictly verified OS-truststore TLS direct fallback (no SSL verification bypass).
        if candidate.status_code >= 400 and _is_tls_chain_error_payload(parsed_json, candidate.text):
            response = await _fetch_official_direct_verified_tls(
                clean_url,
                portal_id=portal_id,
                transport=direct_tls_transport,
            )
            break

        # Guard against Scrapingdog returning a JSON failure payload with HTTP 200.
        content_type_cand = candidate.headers.get("content-type", "").lower()
        is_json_failure_200 = (
            candidate.status_code == 200
            and "application/json" in content_type_cand
            and isinstance(parsed_json, dict)
            and parsed_json.get("success") is False
        )
        if is_json_failure_200:
            if _is_tls_chain_error_payload(parsed_json, candidate.text):
                response = await _fetch_official_direct_verified_tls(
                    clean_url,
                    portal_id=portal_id,
                    transport=direct_tls_transport,
                )
                break
            _raise_for_upstream_status(400, parsed_json)

        if candidate.status_code >= 400:
            if attempt == 0 and _is_transient_scrape_failure(
                candidate.status_code, parsed_json, candidate.text
            ):
                continue
            _raise_for_upstream_status(candidate.status_code, parsed_json)

        response = candidate
        break

    if response is None:
        raise ScrapingdogServiceError("Official webpage extraction failed unexpectedly.", status_code=502)

    content_type = response.headers.get("content-type", "").lower()
    if "application/pdf" in content_type:
        raise ScrapingdogServiceError(
            "Official link is a downloadable PDF document (HTML webpage extraction skipped).",
            status_code=422,
        )

    raw_html = response.text
    extracted = extract_content_from_html(
        raw_html,
        header_last_modified=response.headers.get("last-modified"),
    )

    # Bounded fallback: retry ONCE with dynamic=true ONLY when static extraction hit an empty JS shell.
    if (
        not effective_dynamic
        and not _detect_blocked_or_empty_page_is_waf(raw_html, extracted.extracted_text)
        and detect_js_shell_html(raw_html, extracted)
    ):
        try:
            dyn_resp = await _request_via_scrapingdog_once(
                clean_url,
                api_key=api_key,
                dynamic=True,
                transport=transport,
            )
            if dyn_resp.status_code < 400 and "application/pdf" not in dyn_resp.headers.get("content-type", "").lower():
                dyn_parsed = _try_parse_json_dict(dyn_resp)
                if not (
                    "application/json" in dyn_resp.headers.get("content-type", "").lower()
                    and isinstance(dyn_parsed, dict)
                    and dyn_parsed.get("success") is False
                ):
                    dyn_extracted = extract_content_from_html(
                        dyn_resp.text,
                        header_last_modified=dyn_resp.headers.get("last-modified"),
                    )
                    if len(dyn_extracted.extracted_text.strip()) > len(extracted.extracted_text.strip()):
                        response = dyn_resp
                        raw_html = dyn_resp.text
                        extracted = dyn_extracted
                        effective_dynamic = True
        except ScrapingdogServiceError:
            # Keep initial static response diagnostics if dynamic retry fails.
            pass

    block_or_empty_reason = _detect_blocked_or_empty_page(
        raw_html, extracted.extracted_text
    )
    if block_or_empty_reason:
        raise ScrapingdogServiceError(block_or_empty_reason, status_code=502)

    credit_info = _extract_credit_info(response.headers, {})

    result = OfficialPageExtractResponse(
        source_url=clean_url,
        normalized_domain=validation.normalized_domain,
        matched_portal_id=validation.matched_portal_id,
        evidence_type="full_webpage",
        content_trust_level="untrusted_external_webpage",
        search_snippet=search_snippet,
        cached=False,
        dynamic_rendered=effective_dynamic,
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


def _detect_blocked_or_empty_page_is_waf(raw_html: str, extracted_text: str) -> bool:
    reason = _detect_blocked_or_empty_page(raw_html, extracted_text)
    return bool(reason and "blocked or gated by anti-bot protection" in reason.lower())


async def extract_from_search_results(
    search_response: ScrapingdogSearchResponse,
    *,
    portal_id: Optional[str] = None,
    max_pages: int = 2,
    dynamic: bool = False,
    transport: Optional[httpx.AsyncBaseTransport] = None,
    direct_tls_transport: Optional[httpx.AsyncBaseTransport] = None,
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
                direct_tls_transport=direct_tls_transport,
            )
            extracted_pages.append(page)
        except ScrapingdogServiceError as exc:
            errors.append({"url": item.link, "error": exc.message})

    return extracted_pages, errors
