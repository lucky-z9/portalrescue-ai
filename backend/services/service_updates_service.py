import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import hashlib
import re
import time
from typing import Optional

import httpx

from knowledge.portal_registry import PORTAL_REGISTRY, get_portal
from knowledge.privacy import redact_sensitive_text
from knowledge.source_validator import validate_official_url
from schemas.scrapingdog import ScrapingdogNewsResponse, ScrapingdogSearchResponse
from schemas.service_updates import (
    ServiceUpdateCategory,
    ServiceUpdateItem,
    ServiceUpdatesCacheStatus,
    ServiceUpdatesResponse,
    ServiceUpdateSourceType,
)
from services.evidence_analyzer import canonicalize_official_url
from services.scrapingdog_service import (
    ScrapingdogServiceError,
    _validate_public_http_url,
    search_google,
    search_google_news,
)

IST_TIMEZONE = timezone(timedelta(hours=5, minutes=30))
CACHE_TTL_SECONDS = 1800  # 30 minutes
MAX_CONCURRENT_REQUESTS = 4

_NEWS_PUBLISHER_DOMAINS = frozenset(
    {
        "thehindu.com",
        "indianexpress.com",
        "hindustantimes.com",
        "timesofindia.indiatimes.com",
        "economictimes.indiatimes.com",
        "indiatimes.com",
        "ndtv.com",
        "livemint.com",
        "business-standard.com",
        "deccanherald.com",
        "news18.com",
        "indiatoday.in",
        "zeenews.india.com",
        "financialexpress.com",
        "moneycontrol.com",
        "tribuneindia.com",
        "scroll.in",
        "theprint.in",
        "thequint.com",
        "abplive.com",
        "aajtak.in",
        "jagran.com",
        "amarujala.com",
        "bhaskar.com",
        "oneindia.com",
        "reuters.com",
        "ptinews.com",
        "aninews.in",
        "ddnews.gov.in",
        "newsonair.gov.in",
        "msn.com",
        "yahoo.com",
    }
)

_NEWS_PUBLISHER_NAMES = frozenset(
    {
        "the hindu",
        "the indian express",
        "indian express",
        "hindustan times",
        "times of india",
        "the times of india",
        "the economic times",
        "economic times",
        "ndtv",
        "mint",
        "livemint",
        "business standard",
        "deccan herald",
        "news18",
        "india today",
        "zee news",
        "financial express",
        "moneycontrol",
        "the tribune",
        "pti",
        "ani",
        "dd news",
        "aaj tak",
        "abp news",
    }
)

_EVENT_DATE_PATTERN = re.compile(
    r"\b(?:maintenance|outage|disruption|downtime|unavailable|incident|went\s+down|resumed|glitch)\s+"
    r"(?:on|since|from|dated)?\s*[:,-]?\s*"
    r"("
    r"(?:0?[1-9]|[12]\d|3[01])\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|"
    r"jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+20\d{2}"
    r"|"
    r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|"
    r"jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+"
    r"(?:0?[1-9]|[12]\d|3[01]),?\s+20\d{2}"
    r"|"
    r"20\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])"
    r"|"
    r"(?:0?[1-9]|[12]\d|3[01])[-/](?:0?[1-9]|1[0-2])[-/]20\d{2}"
    r")\b",
    re.IGNORECASE,
)

_NON_EVENT_DATE_GUARD = re.compile(
    r"\b(?:last\s+date|deadline|due\s+date|closing\s+date|apply\s+before|installment\s+date)\b",
    re.IGNORECASE,
)

_DATE_ONLY_YYYY_MM_DD = re.compile(r"^\d{4}-\d{2}-\d{2}$")

# Portal mapping phrases ordered specifically so unrelated generic words don't trigger a false portal match
_PORTAL_CONTEXT_RULES: tuple[tuple[str, str, tuple[str, ...]], ...] = (
    (
        "nsp",
        "National Scholarship Portal (NSP)",
        ("national scholarship portal", "scholarships.gov.in", "nsp otr", "nsp scholarship"),
    ),
    (
        "parivahan",
        "Parivahan / Sarathi",
        ("parivahan", "sarathi.parivahan", "vahan.parivahan", "sarathi portal", "vahan portal"),
    ),
    (
        "pm_kisan",
        "PM-KISAN",
        ("pm-kisan", "pm kisan", "pmkisan", "pradhan mantri kisan samman nidhi"),
    ),
    (
        "uidai",
        "UIDAI (Aadhaar)",
        ("uidai", "myaadhaar", "aadhaar seva", "aadhaar update", "aadhaarfacerd"),
    ),
    (
        "income_tax",
        "Income Tax Portal",
        ("incometax.gov.in", "income tax portal", "income tax e-filing", "itr e-filing"),
    ),
    (
        "umang",
        "UMANG",
        ("umang portal", "umang app", "web.umang.gov.in", "umang service"),
    ),
)


@dataclass
class _CachedUpdatesEntry:
    expires_at: float
    response: ServiceUpdatesResponse


_SERVICE_UPDATES_CACHE: dict[tuple[str, str, str, str, str], _CachedUpdatesEntry] = {}
_INFLIGHT_LOCKS: dict[tuple[str, str, str, str, str], asyncio.Lock] = {}


def clear_service_updates_cache() -> None:
    """Clear the service updates TTL cache and in-flight locks (useful in tests)."""
    _SERVICE_UPDATES_CACHE.clear()
    _INFLIGHT_LOCKS.clear()


def _format_ist_datetime(dt: datetime) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    ist_dt = dt.astimezone(IST_TIMEZONE)
    return ist_dt.strftime("%d %b %Y, %H:%M IST")


def _utc_now_ist_string() -> str:
    return _format_ist_datetime(datetime.now(timezone.utc))


def parse_publication_date_ist(raw_date: Optional[str]) -> Optional[str]:
    """
    Parse ISO-8601 or RFC dates cleanly into IST without inventing missing dates.
    Preserves clean date-only or relative upstream strings when timestamp precision isn't given.
    """
    if not raw_date:
        return None
    cleaned = raw_date.strip()
    if not cleaned:
        return None

    if _DATE_ONLY_YYYY_MM_DD.fullmatch(cleaned):
        try:
            d = datetime.strptime(cleaned, "%Y-%m-%d")
            return d.strftime("%d %b %Y")
        except ValueError:
            return cleaned

    iso_candidate = cleaned[:-1] + "+00:00" if cleaned.endswith("Z") else cleaned
    try:
        dt = datetime.fromisoformat(iso_candidate)
        if dt.tzinfo is None and "T" not in cleaned and ":" not in cleaned:
            return dt.strftime("%d %b %Y")
        return _format_ist_datetime(dt)
    except ValueError:
        pass

    try:
        dt_rfc = parsedate_to_datetime(cleaned)
        return _format_ist_datetime(dt_rfc)
    except (TypeError, ValueError):
        pass

    return cleaned


def extract_explicit_event_date(headline: str, snippet: str) -> Optional[str]:
    """
    Extract an explicit service-event / maintenance / disruption date only when directly stated.
    Never infers event dates from publication dates, deadlines, or installment announcements.
    """
    for candidate in (headline, snippet):
        if not candidate:
            continue
        match = _EVENT_DATE_PATTERN.search(candidate)
        if not match:
            continue
        window_start = max(0, match.start() - 25)
        context_slice = candidate[window_start : match.end() + 20]
        if _NON_EVENT_DATE_GUARD.search(context_slice):
            continue
        return match.group(1).strip()
    return None


def _domain_matches(hostname: str, candidate: str) -> bool:
    return hostname == candidate or hostname.endswith(f".{candidate}")


def classify_source_type(
    url: str,
    publisher_name: Optional[str],
    normalized_domain: Optional[str],
) -> ServiceUpdateSourceType:
    """
    Strictly classify a URL into official_notice, news_report, or other_public_source:
    - official_notice ONLY when URL passes exact PORTAL_REGISTRY official-domain allowlist.
    - news_report only for recognized independent news publishers.
    - other_public_source otherwise.
    """
    official_check = validate_official_url(url, require_https=True)
    if official_check.is_valid:
        return "official_notice"

    host = (normalized_domain or "").strip().lower()
    if host and any(_domain_matches(host, d) for d in _NEWS_PUBLISHER_DOMAINS):
        return "news_report"

    pub_lower = (publisher_name or "").strip().lower()
    if pub_lower and any(name in pub_lower for name in _NEWS_PUBLISHER_NAMES):
        return "news_report"

    return "other_public_source"


def map_item_portal(
    url: str,
    headline: str,
    snippet: str,
    *,
    requested_portal_id: Optional[str] = None,
) -> tuple[Optional[str], str]:
    """
    Identify related government portal using URL domain first, then explicit multi-word
    or domain-qualified evidence across title and snippet (not loose single words).
    """
    official_check = validate_official_url(url, require_https=False)
    if official_check.is_valid and official_check.matched_portal_id:
        portal = get_portal(official_check.matched_portal_id)
        if portal:
            return portal.id, portal.name

    combined = f"{url} {headline} {snippet}".lower()
    for pid, display_name, phrases in _PORTAL_CONTEXT_RULES:
        if any(phrase in combined for phrase in phrases):
            return pid, display_name

    # Word-bounded short alias check only when supported by portal/service wording in text
    if requested_portal_id:
        portal_def = get_portal(requested_portal_id)
        if portal_def and any(
            re.search(rf"(?<!\w){re.escape(alias.lower())}(?!\w)", combined)
            for alias in portal_def.aliases
            if len(alias) >= 3
        ):
            return portal_def.id, portal_def.name

    return None, "Public Services (General)"


def map_item_category(
    headline: str,
    snippet: str,
    portal_id: Optional[str],
    *,
    fallback_category: Optional[ServiceUpdateCategory] = None,
) -> ServiceUpdateCategory:
    """Classify item cleanly into one of the five Service Updates categories."""
    text = f"{headline} {snippet}".lower()
    if any(tok in text for tok in ("outage", "maintenance", "downtime", "server down", "login issue", "unable to access", "not working", "error ")):
        return "access"
    if any(tok in text for tok in ("dbt", "pfms", "payment", "installment", "instalment", "refund", "fee reconciliation")):
        return "payments"
    if portal_id == "pm_kisan" or any(tok in text for tok in ("pm-kisan", "pm kisan", "pmkisan", "farmer", "land seeding")):
        return "farmer"
    if portal_id == "nsp" or any(tok in text for tok in ("scholarship", "nsp ", "otr ", "fellowship")):
        return "scholarship"
    if fallback_category:
        return fallback_category
    return "announcements"


def _build_news_queries(
    portal_id: Optional[str],
    category: Optional[str],
    user_query: Optional[str],
) -> list[str]:
    if user_query and user_query.strip():
        return [user_query.strip()]

    portal_news_queries = {
        "nsp": "National Scholarship Portal NSP",
        "parivahan": "Parivahan Sarathi Vahan",
        "pm_kisan": "PM KISAN",
        "uidai": "UIDAI Aadhaar",
        "income_tax": "Income Tax portal India",
        "umang": "UMANG app",
    }
    if portal_id and portal_id in portal_news_queries:
        return [portal_news_queries[portal_id]]

    category_news_queries = {
        "scholarship": "National Scholarship Portal",
        "payments": "PM KISAN OR PFMS DBT",
        "access": "Income Tax OR UIDAI portal outage",
        "farmer": "PM KISAN",
        "announcements": "UIDAI OR PM KISAN",
    }
    if category and category in category_news_queries:
        return [category_news_queries[category]]

    return ["PM KISAN OR UIDAI OR Income Tax portal"]


def _build_official_search_plans(
    portal_id: Optional[str],
    category: Optional[str],
    user_query: Optional[str],
) -> list[tuple[Optional[str], str]]:
    """Build targeted site-scoped Google Search queries constrained to registered domains."""
    extra_kw = f" {user_query.strip()}" if user_query and user_query.strip() else " update OR announcement OR notice"

    if portal_id:
        portal = get_portal(portal_id)
        if portal:
            site_clause = " OR ".join(f"site:{d}" for d in portal.trusted_domains[:2])
            return [(portal.id, f"({site_clause}){extra_kw}".strip())]

    if category == "scholarship":
        return [("nsp", f"(site:scholarships.gov.in OR site:nsp.gov.in){extra_kw}")]
    if category == "farmer":
        return [("pm_kisan", f"site:pmkisan.gov.in{extra_kw}")]
    if category == "access":
        return [
            (None, f"(site:uidai.gov.in OR site:scholarships.gov.in OR site:www.incometax.gov.in){extra_kw}"),
        ]

    # Broad official discovery across all 6 portals in 2 bounded batched site queries
    return [
        (None, f"(site:scholarships.gov.in OR site:uidai.gov.in OR site:pmkisan.gov.in){extra_kw}"),
        (None, f"(site:parivahan.gov.in OR site:www.incometax.gov.in OR site:web.umang.gov.in){extra_kw}"),
    ]


def _make_item_id(canonical_url: str, headline: str) -> str:
    digest = hashlib.sha1(f"{canonical_url}|{headline.lower()}".encode("utf-8")).hexdigest()[:12]
    return f"upd-{digest}"


async def get_live_service_updates(
    *,
    portal: Optional[str] = None,
    category: Optional[str] = None,
    source_type: Optional[str] = None,
    q: Optional[str] = None,
    language: str = "en",
    refresh: bool = False,
    search_transport: Optional[httpx.AsyncBaseTransport] = None,
    news_transport: Optional[httpx.AsyncBaseTransport] = None,
) -> ServiceUpdatesResponse:
    """
    Fetch, validate, classify, deduplicate, and cache live service updates using
    Scrapingdog Google News API v2 and targeted Scrapingdog Google Search.
    """
    norm_portal = (portal or "all").strip().lower()
    if norm_portal == "all" or norm_portal not in {p.id for p in PORTAL_REGISTRY}:
        effective_portal_id: Optional[str] = None
        norm_portal = "all"
    else:
        effective_portal_id = norm_portal

    valid_categories = {"scholarship", "payments", "access", "farmer", "announcements"}
    norm_category = (category or "all").strip().lower()
    effective_category: Optional[ServiceUpdateCategory] = (
        norm_category if norm_category in valid_categories else None  # type: ignore[assignment]
    )
    if effective_category is None:
        norm_category = "all"

    valid_source_types = {"official_notice", "news_report", "other_public_source"}
    norm_source_type = (source_type or "all").strip().lower()
    if norm_source_type not in valid_source_types:
        norm_source_type = "all"

    clean_q = redact_sensitive_text((q or "").strip())
    norm_lang = (language or "en").strip().lower()[:5] or "en"

    cache_key = (norm_portal, norm_category, norm_source_type, clean_q.lower(), norm_lang)
    now = time.monotonic()

    if not refresh:
        cached = _SERVICE_UPDATES_CACHE.get(cache_key)
        if cached is not None and cached.expires_at > now:
            return cached.response.model_copy(update={"cache_status": "cached"})
        if cached is not None:
            _SERVICE_UPDATES_CACHE.pop(cache_key, None)

    lock = _INFLIGHT_LOCKS.setdefault(cache_key, asyncio.Lock())
    async with lock:
        # Re-check cache after acquiring lock in case a concurrent caller just populated it
        now_locked = time.monotonic()
        if not refresh:
            cached_again = _SERVICE_UPDATES_CACHE.get(cache_key)
            if cached_again is not None and cached_again.expires_at > now_locked:
                return cached_again.response.model_copy(update={"cache_status": "cached"})

        semaphore = asyncio.Semaphore(MAX_CONCURRENT_REQUESTS)
        warnings: list[str] = []

        should_fetch_news = norm_source_type in ("all", "news_report", "other_public_source")
        should_fetch_official = norm_source_type in ("all", "official_notice")

        news_queries = _build_news_queries(effective_portal_id, effective_category, clean_q) if should_fetch_news else []
        official_plans = _build_official_search_plans(effective_portal_id, effective_category, clean_q) if should_fetch_official else []

        async def _run_news(query_str: str):
            async with semaphore:
                return await search_google_news(
                    query_str,
                    country="in",
                    language=norm_lang,
                    use_cache=not refresh,
                    transport=news_transport,
                )

        async def _run_official(p_id: Optional[str], query_str: str):
            async with semaphore:
                return await search_google(
                    query_str,
                    portal_id=p_id,
                    country="in",
                    domain="google.co.in",
                    language="en",
                    use_cache=not refresh,
                    transport=search_transport,
                )

        tasks: list[tuple[str, asyncio.Future]] = []
        for nq in news_queries:
            tasks.append(("news", asyncio.ensure_future(_run_news(nq))))
        for p_id, oq in official_plans:
            tasks.append(("official", asyncio.ensure_future(_run_official(p_id, oq))))

        raw_outcomes = await asyncio.gather(*(t[1] for t in tasks), return_exceptions=True)

        news_responses: list[ScrapingdogNewsResponse] = []
        search_responses: list[ScrapingdogSearchResponse] = []
        fatal_errors: list[ScrapingdogServiceError] = []

        for (kind, _task), outcome in zip(tasks, raw_outcomes):
            if isinstance(outcome, ScrapingdogServiceError):
                fatal_errors.append(outcome)
                warnings.append(outcome.message)
            elif isinstance(outcome, Exception):
                warnings.append("Upstream service updates request failed unexpectedly.")
            elif kind == "news":
                news_responses.append(outcome)  # type: ignore[arg-type]
            else:
                search_responses.append(outcome)  # type: ignore[arg-type]

        if not news_responses and not search_responses and fatal_errors:
            # Propagate primary rate-limit / auth / timeout status cleanly when nothing succeeded
            first_err = fatal_errors[0]
            raise ScrapingdogServiceError(first_err.message, status_code=first_err.status_code)

        merged_items: list[ServiceUpdateItem] = []
        seen_urls: set[str] = set()
        seen_headlines: set[str] = set()
        rejected_total = 0
        duplicates_removed = 0
        credit_info: dict[str, str] = {}

        # Process Official Search results first so verified official announcements take priority
        for s_resp in search_responses:
            rejected_total += s_resp.rejected_count
            if s_resp.credit_info:
                credit_info.update(s_resp.credit_info)
            for item in s_resp.results:
                canon = canonicalize_official_url(item.link)
                headline_key = " ".join(item.title.lower().split())
                if (canon and canon in seen_urls) or (headline_key and headline_key in seen_headlines):
                    duplicates_removed += 1
                    continue

                pid, pname = map_item_portal(
                    item.link,
                    item.title,
                    item.snippet,
                    requested_portal_id=effective_portal_id,
                )
                src_type = classify_source_type(
                    item.link, item.source or item.normalized_domain, item.normalized_domain
                )
                cat = map_item_category(
                    item.title,
                    item.snippet,
                    pid,
                    fallback_category=effective_category or "announcements",
                )
                if canon:
                    seen_urls.add(canon)
                if headline_key:
                    seen_headlines.add(headline_key)

                merged_items.append(
                    ServiceUpdateItem(
                        id=_make_item_id(canon or item.link, item.title),
                        headline=item.title,
                        summary=item.snippet,
                        original_source_url=item.link,
                        normalized_domain=item.normalized_domain,
                        source_name=item.source or item.normalized_domain or "Official Portal",
                        source_type=src_type,
                        portal_id=pid,
                        portal_name=pname,
                        category=cat,
                        publication_date=None,
                        event_date=extract_explicit_event_date(item.title, item.snippet),
                        thumbnail_url=None,
                        authors=[],
                        workspace_query=item.title,
                    )
                )

        # Process Google News v2 results
        for n_resp in news_responses:
            rejected_total += n_resp.rejected_count
            if n_resp.credit_info:
                credit_info.update(n_resp.credit_info)
            for item in n_resp.news_results:
                is_safe, norm_dom = _validate_public_http_url(item.link)
                if not is_safe:
                    rejected_total += 1
                    continue

                canon = canonicalize_official_url(item.link)
                headline_key = " ".join(item.title.lower().split())
                if (canon and canon in seen_urls) or (headline_key and headline_key in seen_headlines):
                    duplicates_removed += 1
                    continue

                pid, pname = map_item_portal(
                    item.link,
                    item.title,
                    item.snippet,
                    requested_portal_id=effective_portal_id,
                )
                src_type = classify_source_type(item.link, item.source, norm_dom)
                cat = map_item_category(
                    item.title,
                    item.snippet,
                    pid,
                    fallback_category=effective_category or "announcements",
                )
                if canon:
                    seen_urls.add(canon)
                if headline_key:
                    seen_headlines.add(headline_key)

                merged_items.append(
                    ServiceUpdateItem(
                        id=_make_item_id(canon or item.link, item.title),
                        headline=item.title,
                        summary=item.snippet or f"{item.source or norm_dom or 'News'} report",
                        original_source_url=item.link,
                        normalized_domain=norm_dom,
                        source_name=item.source or norm_dom or "News Source",
                        source_type=src_type,
                        portal_id=pid,
                        portal_name=pname,
                        category=cat,
                        publication_date=parse_publication_date_ist(item.date),
                        event_date=extract_explicit_event_date(item.title, item.snippet),
                        thumbnail_url=item.thumbnail,
                        authors=item.authors,
                        workspace_query=item.title,
                    )
                )

        # Apply exact requested filters cleanly
        filtered = [
            item
            for item in merged_items
            if (effective_portal_id is None or item.portal_id == effective_portal_id)
            and (effective_category is None or item.category == effective_category)
            and (norm_source_type == "all" or item.source_type == norm_source_type)
        ]

        cache_status: ServiceUpdatesCacheStatus = (
            "partial_warnings" if warnings else "fresh"
        )
        result = ServiceUpdatesResponse(
            items=filtered,
            total=len(filtered),
            fetched_at=_utc_now_ist_string(),
            cache_status=cache_status,
            warnings=warnings,
            rejected_unapproved_urls_count=rejected_total,
            duplicate_items_removed=duplicates_removed,
            credit_info=credit_info,
        )

        # Only cache non-warning responses (or partial responses with items) for 30 minutes
        if not warnings or filtered:
            _SERVICE_UPDATES_CACHE[cache_key] = _CachedUpdatesEntry(
                expires_at=time.monotonic() + CACHE_TTL_SECONDS,
                response=result,
            )

        return result
