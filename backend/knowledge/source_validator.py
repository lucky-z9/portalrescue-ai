import ipaddress
from typing import Optional
from urllib.parse import urlparse

from pydantic import BaseModel

from knowledge.portal_registry import PORTAL_REGISTRY, PortalDefinition, get_portal


class SourceValidationResult(BaseModel):
    """Structured outcome of validating whether a URL belongs to an official domain."""

    is_valid: bool
    url: str
    normalized_domain: Optional[str] = None
    matched_portal_id: Optional[str] = None
    reason: str


def _is_ip_literal(hostname: str) -> bool:
    cleaned = hostname.strip("[]")
    try:
        ipaddress.ip_address(cleaned)
        return True
    except ValueError:
        return False


def _domain_matches_trusted(hostname: str, trusted_domain: str) -> bool:
    """
    Strict domain matcher:
    - Exact match: hostname == trusted_domain
    - Subdomain match: hostname ends with '.' + trusted_domain
    Prevents prefix/suffix lookalikes such as 'fakescholarships.gov.in'
    or 'scholarships.gov.in.attacker.com'.
    """
    return hostname == trusted_domain or hostname.endswith(f".{trusted_domain}")


def validate_official_url(
    url: str,
    portal_id: Optional[str] = None,
    *,
    require_https: bool = True,
) -> SourceValidationResult:
    """
    Validate that a retrieved URL belongs strictly to an explicitly allowed
    official domain from the Portal Registry.
    """
    raw = (url or "").strip()
    if not raw:
        return SourceValidationResult(
            is_valid=False,
            url=raw,
            reason="URL is empty.",
        )

    try:
        parsed = urlparse(raw)
    except ValueError:
        return SourceValidationResult(
            is_valid=False,
            url=raw,
            reason="URL could not be parsed.",
        )

    scheme = parsed.scheme.lower()
    allowed_schemes = ("https",) if require_https else ("https", "http")
    if scheme not in allowed_schemes:
        return SourceValidationResult(
            is_valid=False,
            url=raw,
            reason=f"Disallowed URL scheme '{scheme or 'missing'}'.",
        )

    if parsed.username or parsed.password or "@" in parsed.netloc:
        return SourceValidationResult(
            is_valid=False,
            url=raw,
            reason="URLs with embedded userinfo (@) are rejected.",
        )

    hostname = (parsed.hostname or "").strip().lower().rstrip(".")
    if not hostname:
        return SourceValidationResult(
            is_valid=False,
            url=raw,
            reason="URL is missing a valid hostname.",
        )

    # Reject non-ASCII homographs and Punycode lookalike domains.
    if not hostname.isascii() or "xn--" in hostname:
        return SourceValidationResult(
            is_valid=False,
            url=raw,
            normalized_domain=hostname,
            reason="Internationalized or punycode domains are rejected to prevent homograph spoofing.",
        )

    if _is_ip_literal(hostname):
        return SourceValidationResult(
            is_valid=False,
            url=raw,
            normalized_domain=hostname,
            reason="Direct IP address URLs are not allowed.",
        )

    if parsed.port is not None:
        return SourceValidationResult(
            is_valid=False,
            url=raw,
            normalized_domain=hostname,
            reason="Custom port numbers are not allowed for official portal links.",
        )

    candidates: tuple[PortalDefinition, ...]
    if portal_id is not None:
        target = get_portal(portal_id)
        if target is None:
            return SourceValidationResult(
                is_valid=False,
                url=raw,
                normalized_domain=hostname,
                reason=f"Unknown portal_id '{portal_id}'.",
            )
        candidates = (target,)
    else:
        candidates = PORTAL_REGISTRY

    for portal in candidates:
        for trusted in portal.trusted_domains:
            if _domain_matches_trusted(hostname, trusted.lower()):
                return SourceValidationResult(
                    is_valid=True,
                    url=raw,
                    normalized_domain=hostname,
                    matched_portal_id=portal.id,
                    reason=f"Matched trusted domain '{trusted}' for {portal.name}.",
                )

    return SourceValidationResult(
        is_valid=False,
        url=raw,
        normalized_domain=hostname,
        reason="Domain is not in the allowed official portal registry.",
    )
