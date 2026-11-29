import re
from typing import Iterable

PRIVACY_NOTICE = (
    "Never share your Aadhaar number, OTP, password, or banking credentials."
)

# 12-digit Aadhaar number patterns (with optional spaces or hyphens)
_AADHAAR_PATTERN = re.compile(r"(?<!\d)(\d{4}[\s-]?\d{4}[\s-]?\d{4})(?!\d)")

# OTP disclosures such as "OTP is 482910" or "otp: 1234"
_OTP_DISCLOSURE_PATTERN = re.compile(
    r"\b(otp|one[\s-]?time[\s-]?password)\s*(?:is|hai|=|:|-)?\s*(\d{4,8})\b",
    re.IGNORECASE,
)

# Password / PIN / MPIN / CVV disclosures
_SECRET_DISCLOSURE_PATTERN = re.compile(
    r"\b(password|passwd|pwd|mpin|pin|cvv)\s*(?:is|hai|=|:|-)\s*([^\s,;]+)",
    re.IGNORECASE,
)

# 16-digit card or 11-18 digit bank account numbers when accompanied by banking words
_BANK_CONTEXT_PATTERN = re.compile(
    r"\b(account|a/c|acct|ifsc|bank|card|debit|credit|upi)\b",
    re.IGNORECASE,
)
_LONG_DIGITS_PATTERN = re.compile(r"(?<!\d)\d{11,18}(?!\d)")
_IFSC_PATTERN = re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b")

# Forbidden solicitation phrases for assistant / clarification prompts
_FORBIDDEN_SOLICITATION_PATTERN = re.compile(
    r"\b("
    r"enter|share|provide|send|give|type|tell\s+me"
    r")\b.{0,30}\b("
    r"aadhaar\s*(?:number|no\.?|id)|"
    r"uid\s*number|"
    r"otp|"
    r"password|"
    r"mpin|"
    r"cvv|"
    r"bank\s*account|"
    r"atm\s*pin|"
    r"upi\s*pin|"
    r"banking\s*credentials"
    r")\b",
    re.IGNORECASE,
)


def detect_sensitive_user_data(text: str) -> list[str]:
    """Identify categories of sensitive personal/banking data present in text."""
    findings: list[str] = []
    if _AADHAAR_PATTERN.search(text):
        findings.append("aadhaar_number")
    if _OTP_DISCLOSURE_PATTERN.search(text):
        findings.append("otp")
    if _SECRET_DISCLOSURE_PATTERN.search(text):
        findings.append("password_or_pin")
    if _BANK_CONTEXT_PATTERN.search(text) and (
        _LONG_DIGITS_PATTERN.search(text) or _IFSC_PATTERN.search(text)
    ):
        findings.append("banking_details")
    return findings


def redact_sensitive_text(text: str) -> str:
    """
    Redact Aadhaar numbers, OTP codes, passwords/PINs, and banking credentials
    before query planning, logging, or forwarding to external services.
    """
    redacted = _OTP_DISCLOSURE_PATTERN.sub(r"\1 [REDACTED_OTP]", text)
    redacted = _SECRET_DISCLOSURE_PATTERN.sub(r"\1 [REDACTED_SECRET]", redacted)
    if _BANK_CONTEXT_PATTERN.search(redacted):
        redacted = _IFSC_PATTERN.sub("[REDACTED_IFSC]", redacted)
        redacted = _LONG_DIGITS_PATTERN.sub("[REDACTED_ACCOUNT]", redacted)
    redacted = _AADHAAR_PATTERN.sub("[REDACTED_AADHAAR]", redacted)
    return redacted


def prompt_requests_sensitive_data(prompt_text: str) -> bool:
    """Return True if an outgoing prompt or clarification asks for forbidden PII/secrets."""
    return bool(_FORBIDDEN_SOLICITATION_PATTERN.search(prompt_text))


def filter_safe_clarifications(questions: Iterable[str]) -> list[str]:
    """Ensure clarification prompts never request Aadhaar, OTPs, passwords, or bank info."""
    safe: list[str] = []
    for question in questions:
        if not prompt_requests_sensitive_data(question):
            safe.append(question)
    return safe


def safe_log_payload(text: str, *, max_length: int = 120) -> str:
    """Produce a redacted, bounded string safe for application logs."""
    cleaned = redact_sensitive_text(text).replace("\n", " ").strip()
    if len(cleaned) > max_length:
        return f"{cleaned[:max_length]}..."
    return cleaned
