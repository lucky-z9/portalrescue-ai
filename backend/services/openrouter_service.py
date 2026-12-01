import asyncio
import json
import os
from pathlib import Path
import re
from typing import Any, Callable, Optional

from dotenv import load_dotenv
from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    OpenAI,
    PermissionDeniedError,
    RateLimitError,
)
from pydantic import ValidationError

from schemas.evidence import EvidenceBundle
from schemas.gemini import GeminiRescuePlan
from schemas.rescue import LanguageCode
from services import gemini_service

OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OPENROUTER_KEYS_URL = "https://openrouter.ai/keys"
OPENROUTER_MODELS_URL = "https://openrouter.ai/models"
DEFAULT_OPENROUTER_MODEL = "openai/gpt-4o-mini"
BACKEND_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
OPENROUTER_TIMEOUT_SECONDS = 45.0
_FALSY_ENV_VALUES = {"0", "false", "no", "off"}

_SCHEMA_JSON_GUIDE = """
Return ONLY a valid JSON object matching this exact structure (no markdown prose outside JSON):
{
  "problem_understanding": "1-2 short, plain-language sentences explaining the problem for a citizen without technical jargon",
  "likely_cause": "1 short simple sentence explaining why this usually happens, or null if not confirmed by evidence",
  "solution_steps": [
    {
      "title": "short action title (4-8 words)",
      "description": "clear 1-sentence instruction in plain language",
      "mobile_text": "very concise instruction"
    }
  ],
  "required_documents": ["only documents explicitly confirmed in the official evidence"],
  "checklist": ["short action items matching solution_steps"],
  "cited_urls": ["exact URLs chosen ONLY from allowed_source_urls"],
  "warnings": ["1-2 short practical safety notes, e.g., never share OTP or Aadhaar number"],
  "limitations": ["short plain-language limitation only if full page could not load or evidence is incomplete"],
  "evidence_confidence": "supported | partial | unconfirmed",
  "explanation_heading": "short localized heading (2-5 words)",
  "assistant_summary": "1-2 short conversational sentences giving the direct answer/outcome and what to do next in requested_response_language"
}
Rules reminder:
- Prefer 2 to 4 clear steps in solution_steps when supported by evidence (maximum 4).
- Never mention backend/system words (Scrapingdog, OpenRouter, EvidenceBundle, search_snippet, full_webpage, retrieval_status).
- Never set evidence_confidence to "supported" when has_full_webpage_evidence is false.
- If only snippets exist, explain simply in assistant_summary that only a brief official preview was readable and advise checking the official link directly.
- Cite ONLY exact URLs present in allowed_source_urls.
""".strip()


class OpenRouterServiceError(Exception):
    """Sanitized exception for OpenRouter API failures without exposing API keys."""

    def __init__(
        self,
        message: str,
        status_code: int = 502,
        diagnostics: Optional[dict[str, Any]] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.diagnostics = diagnostics or {}


def _clean_secret_value(raw: Optional[str]) -> str:
    value = (raw or "").strip()
    if len(value) >= 2 and (
        (value.startswith('"') and value.endswith('"'))
        or (value.startswith("'") and value.endswith("'"))
    ):
        value = value[1:-1].strip()
    return value


def _sanitize_openrouter_text(text: str) -> str:
    sanitized = gemini_service._sanitize_secret_tokens(str(text or ""))
    val = _clean_secret_value(os.getenv("OPENROUTER_API_KEY"))
    if val and len(val) >= 6:
        sanitized = sanitized.replace(val, "[REDACTED_KEY]")
    sanitized = re.sub(r"\bsk-or-v1-[0-9A-Za-z_-]{8,}\b", "[REDACTED_KEY]", sanitized)
    return sanitized


def get_openrouter_model_name() -> str:
    """Return configured OpenRouter model slug, defaulting to openai/gpt-4o-mini."""
    env_model = _clean_secret_value(os.getenv("OPENROUTER_MODEL"))
    if not env_model and BACKEND_ENV_PATH.exists():
        load_dotenv(dotenv_path=BACKEND_ENV_PATH, override=False)
        env_model = _clean_secret_value(os.getenv("OPENROUTER_MODEL"))
    return env_model or DEFAULT_OPENROUTER_MODEL


def is_openrouter_configured() -> bool:
    """Check whether OPENROUTER_API_KEY is present without exposing its value."""
    key = _clean_secret_value(os.getenv("OPENROUTER_API_KEY"))
    if not key and BACKEND_ENV_PATH.exists():
        load_dotenv(dotenv_path=BACKEND_ENV_PATH, override=False)
        key = _clean_secret_value(os.getenv("OPENROUTER_API_KEY"))
    return bool(key)


def is_openrouter_enabled() -> bool:
    """
    Determine whether live OpenRouter synthesis is enabled.
    Returns False if OPENROUTER_ENABLED is explicitly falsy or OPENROUTER_API_KEY is missing.
    """
    if BACKEND_ENV_PATH.exists():
        load_dotenv(dotenv_path=BACKEND_ENV_PATH, override=False)
    flag_raw = _clean_secret_value(os.getenv("OPENROUTER_ENABLED")).lower()
    if flag_raw in _FALSY_ENV_VALUES:
        return False
    return is_openrouter_configured()


def get_openrouter_api_key() -> str:
    """Read OPENROUTER_API_KEY from environment/backend/.env or fail with a helpful setup message."""
    key = _clean_secret_value(os.getenv("OPENROUTER_API_KEY"))
    if not key and BACKEND_ENV_PATH.exists():
        load_dotenv(dotenv_path=BACKEND_ENV_PATH, override=False)
        key = _clean_secret_value(os.getenv("OPENROUTER_API_KEY"))
    if not key:
        raise OpenRouterServiceError(
            f"OPENROUTER_API_KEY is not set. Create an API key at {OPENROUTER_KEYS_URL} and set OPENROUTER_API_KEY.",
            status_code=503,
        )
    return key


def create_openrouter_client(api_key: Optional[str] = None) -> OpenAI:
    """
    Create an OpenAI SDK client pointed at OpenRouter's API v1 endpoint
    (`https://openrouter.ai/api/v1`) using OPENROUTER_API_KEY.
    """
    resolved_key = (
        _clean_secret_value(api_key)
        if api_key is not None
        else get_openrouter_api_key()
    )
    if not resolved_key:
        raise OpenRouterServiceError(
            f"OPENROUTER_API_KEY is not set. Create an API key at {OPENROUTER_KEYS_URL} and set OPENROUTER_API_KEY.",
            status_code=503,
        )
    return OpenAI(
        base_url=OPENROUTER_BASE_URL,
        api_key=resolved_key,
        timeout=OPENROUTER_TIMEOUT_SECONDS,
    )


def _extra_headers() -> dict[str, str]:
    site_url = _clean_secret_value(os.getenv("OPENROUTER_SITE_URL")) or "http://localhost:5175"
    return {
        "HTTP-Referer": site_url,
        "X-OpenRouter-Title": "PortalRescue AI",
    }


def _strip_json_code_fences(raw_text: str) -> str:
    cleaned = (raw_text or "").strip()
    fence_match = re.match(r"^```(?:json)?\s*\n?(.*?)\n?```$", cleaned, re.DOTALL | re.IGNORECASE)
    if fence_match:
        return fence_match.group(1).strip()
    if not cleaned.startswith("{"):
        first_brace = cleaned.find("{")
        last_brace = cleaned.rfind("}")
        if first_brace != -1 and last_brace > first_brace:
            return cleaned[first_brace : last_brace + 1].strip()
    return cleaned


def _extract_completion_text(completion: Any) -> str:
    if isinstance(completion, str):
        text = completion.strip()
        if not text:
            raise OpenRouterServiceError("OpenRouter returned an empty response.", status_code=502)
        return text

    choices = getattr(completion, "choices", None)
    if isinstance(choices, list) and choices:
        first_choice = choices[0]
        finish_reason = str(getattr(first_choice, "finish_reason", "") or "").lower()
        if finish_reason == "content_filter":
            raise OpenRouterServiceError(
                "OpenRouter blocked the response due to content moderation.",
                status_code=502,
            )
        msg = getattr(first_choice, "message", None)
        content = getattr(msg, "content", None) if msg is not None else None
        if isinstance(content, str) and content.strip():
            return content.strip()
        if isinstance(content, list):
            parts = [
                str(part.get("text") or "")
                for part in content
                if isinstance(part, dict) and part.get("type") in ("text", "output_text")
            ]
            joined = "".join(parts).strip()
            if joined:
                return joined

    text_attr = getattr(completion, "text", None)
    if isinstance(text_attr, str) and text_attr.strip():
        return text_attr.strip()

    raise OpenRouterServiceError("OpenRouter returned an empty response.", status_code=502)


def extract_sanitized_openrouter_diagnostics(exc: Exception) -> dict[str, Any]:
    """Return non-secret diagnostics for OpenRouter/OpenAI SDK failures."""
    diagnostics: dict[str, Any] = {
        "endpoint_domain": "openrouter.ai",
        "auth_method": "Bearer OPENROUTER_API_KEY",
        "exception_type": type(exc).__name__,
    }
    status_code = getattr(exc, "status_code", None)
    if isinstance(status_code, int):
        diagnostics["http_status"] = status_code
    raw_msg = _sanitize_openrouter_text(str(exc))
    if raw_msg:
        diagnostics["exception_message"] = raw_msg[:400]
    return diagnostics


def _map_openrouter_exception(exc: Exception) -> OpenRouterServiceError:
    diagnostics = extract_sanitized_openrouter_diagnostics(exc)
    status_code = getattr(exc, "status_code", None)
    raw_lower = _sanitize_openrouter_text(str(exc)).lower()

    if isinstance(exc, AuthenticationError) or status_code == 401 or "401" in raw_lower or "unauthorized" in raw_lower:
        return OpenRouterServiceError(
            f"OpenRouter authentication failed (HTTP 401). Verify OPENROUTER_API_KEY from {OPENROUTER_KEYS_URL}.",
            status_code=401,
            diagnostics=diagnostics,
        )
    if status_code == 402 or "insufficient credits" in raw_lower or "payment required" in raw_lower:
        return OpenRouterServiceError(
            "OpenRouter account has insufficient credits (HTTP 402).",
            status_code=402,
            diagnostics=diagnostics,
        )
    if isinstance(exc, PermissionDeniedError) or status_code == 403 or "403" in raw_lower:
        return OpenRouterServiceError(
            "OpenRouter access denied for this key or selected model (HTTP 403).",
            status_code=403,
            diagnostics=diagnostics,
        )
    if isinstance(exc, RateLimitError) or status_code == 429 or "429" in raw_lower or "rate limit" in raw_lower:
        return OpenRouterServiceError(
            "OpenRouter rate limit exceeded (HTTP 429). Please retry shortly.",
            status_code=429,
            diagnostics=diagnostics,
        )
    if status_code == 404 or "not a valid model" in raw_lower or "no endpoints found" in raw_lower or "model not found" in raw_lower:
        return OpenRouterServiceError(
            f"Configured OpenRouter model slug was not found. Pick a valid slug from {OPENROUTER_MODELS_URL}.",
            status_code=502,
            diagnostics=diagnostics,
        )
    if isinstance(exc, APITimeoutError) or "timeout" in raw_lower or "timed out" in raw_lower:
        return OpenRouterServiceError(
            "OpenRouter synthesis request timed out.",
            status_code=504,
            diagnostics=diagnostics,
        )
    if isinstance(exc, APIConnectionError):
        return OpenRouterServiceError(
            "Unable to reach OpenRouter API (https://openrouter.ai/api/v1).",
            status_code=502,
            diagnostics=diagnostics,
        )
    if isinstance(exc, APIStatusError) and isinstance(status_code, int):
        return OpenRouterServiceError(
            f"OpenRouter API error (HTTP {status_code}).",
            status_code=502 if status_code >= 500 else status_code,
            diagnostics=diagnostics,
        )
    return OpenRouterServiceError(
        "OpenRouter failed to generate a grounded response.",
        status_code=502,
        diagnostics=diagnostics,
    )


async def run_openrouter_chat_check(
    prompt: str,
    *,
    model_name: Optional[str] = None,
    system_prompt: str = "You are a concise, accurate assistant for PortalRescue AI.",
    generate_fn: Optional[Callable[[str, str, str], Any]] = None,
) -> tuple[str, str]:
    """
    Execute a single working OpenRouter chat completion request end-to-end
    for health verification or quickstart testing.
    Returns `(reply_text, model_used)`.
    """
    active_model = model_name or get_openrouter_model_name()
    clean_prompt = _sanitize_openrouter_text(prompt.strip())
    if not clean_prompt:
        raise OpenRouterServiceError("Prompt must not be empty.", status_code=422)

    if generate_fn is None:
        api_key = get_openrouter_api_key()

        def _invoke_sdk(model: str, sys_msg: str, user_msg: str) -> Any:
            client = create_openrouter_client(api_key=api_key)
            return client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": sys_msg},
                    {"role": "user", "content": user_msg},
                ],
                temperature=0.1,
                extra_headers=_extra_headers(),
            )

        call_target = _invoke_sdk
    else:
        call_target = generate_fn

    try:
        raw_response = await asyncio.wait_for(
            asyncio.to_thread(call_target, active_model, system_prompt, clean_prompt),
            timeout=OPENROUTER_TIMEOUT_SECONDS,
        )
    except asyncio.TimeoutError:
        raise OpenRouterServiceError("OpenRouter request timed out.", status_code=504) from None
    except OpenRouterServiceError:
        raise
    except Exception as exc:
        raise _map_openrouter_exception(exc) from None

    return _extract_completion_text(raw_response), active_model


def _coerce_plan_list_fields(raw_obj: dict[str, Any]) -> dict[str, Any]:
    """Coerce scalar string or null list fields from json_object responses into list[str]."""
    coerced = dict(raw_obj)
    for field_name in (
        "required_documents",
        "checklist",
        "cited_urls",
        "warnings",
        "limitations",
    ):
        val = coerced.get(field_name)
        if val is None:
            coerced[field_name] = []
        elif isinstance(val, str):
            stripped = val.strip()
            coerced[field_name] = [stripped] if stripped else []
    return coerced


async def synthesize_rescue_plan(
    bundle: EvidenceBundle,
    *,
    response_language: LanguageCode = "en",
    model_name: Optional[str] = None,
    generate_fn: Optional[Callable[[str, str, str], Any]] = None,
) -> tuple[GeminiRescuePlan, str]:
    """
    Synthesize a grounded, schema-validated Rescue Plan from an EvidenceBundle
    using OpenRouter (`https://openrouter.ai/api/v1`) via the OpenAI Python SDK.
    Returns `(plan, model_used)`.
    """
    active_model = model_name or get_openrouter_model_name()
    has_ai_overview = bool(
        bundle.ai_overview
        and bundle.ai_overview.available
        and bundle.ai_overview.summary_text.strip()
    )

    if (
        not bundle.has_full_webpage_evidence
        and not bundle.has_search_snippet_evidence
        and not has_ai_overview
    ):
        return gemini_service._build_no_evidence_plan(bundle, response_language), active_model

    prompt = gemini_service._build_evidence_prompt(bundle, response_language)
    system_prompt = f"{gemini_service._SYSTEM_INSTRUCTION}\n\n{_SCHEMA_JSON_GUIDE}"

    if generate_fn is None:
        api_key = get_openrouter_api_key()

        def _invoke_sdk(model: str, sys_msg: str, user_msg: str) -> Any:
            client = create_openrouter_client(api_key=api_key)
            kwargs: dict[str, Any] = {
                "model": model,
                "messages": [
                    {"role": "system", "content": sys_msg},
                    {"role": "user", "content": user_msg},
                ],
                "temperature": 0.1,
                "extra_headers": _extra_headers(),
            }
            try:
                return client.chat.completions.create(
                    **kwargs,
                    response_format={"type": "json_object"},
                )
            except BadRequestError as bad_req:
                # Some OpenRouter model slugs reject response_format=json_object; retry once in plain text JSON mode.
                if "response_format" in str(bad_req).lower() or "json_object" in str(bad_req).lower():
                    return client.chat.completions.create(**kwargs)
                raise

        call_target = _invoke_sdk
    else:
        call_target = generate_fn

    try:
        raw_response = await asyncio.wait_for(
            asyncio.to_thread(call_target, active_model, system_prompt, prompt),
            timeout=OPENROUTER_TIMEOUT_SECONDS,
        )
    except asyncio.TimeoutError:
        raise OpenRouterServiceError("OpenRouter synthesis request timed out.", status_code=504) from None
    except OpenRouterServiceError:
        raise
    except Exception as exc:
        raise _map_openrouter_exception(exc) from None

    raw_text = _extract_completion_text(raw_response)
    json_candidate = _strip_json_code_fences(raw_text)

    try:
        parsed_plan = GeminiRescuePlan.model_validate_json(json_candidate)
    except ValidationError:
        # Handle slight wrappers / scalar-vs-list coercions gracefully if valid JSON object
        try:
            raw_obj = json.loads(json_candidate)
            if not isinstance(raw_obj, dict):
                raise ValueError("Expected JSON object")
            parsed_plan = GeminiRescuePlan.model_validate(_coerce_plan_list_fields(raw_obj))
        except Exception:
            raise OpenRouterServiceError(
                "OpenRouter returned malformed structured JSON output.",
                status_code=502,
            ) from None

    grounded_plan = gemini_service._enforce_grounding_and_safety(parsed_plan, bundle)
    return grounded_plan, active_model
