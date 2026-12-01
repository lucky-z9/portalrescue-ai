import asyncio
import json
from pathlib import Path
import sys
from types import SimpleNamespace

import httpx
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from schemas.rescue import RescueRequest  # noqa: E402
from services import gemini_service, openrouter_service  # noqa: E402
from services.content_extractor import extract_content_from_html  # noqa: E402
from services.evidence_pipeline import build_evidence_bundle  # noqa: E402
from services.official_page_service import (  # noqa: E402
    clear_scrape_cache,
    fetch_and_extract_official_page,
)
from services.rescue_service import generate_live_rescue_plan  # noqa: E402
from services.scrapingdog_service import ScrapingdogServiceError, clear_search_cache  # noqa: E402

DUMMY_SCRAPINGDOG_KEY = "dummy_scrapingdog_improve_key_123"
DUMMY_OPENROUTER_KEY = "sk-or-v1-dummy_improve_openrouter_key_123456"


@pytest.fixture(autouse=True)
def isolate_env_and_caches(monkeypatch: pytest.MonkeyPatch) -> None:
    clear_search_cache()
    clear_scrape_cache()
    monkeypatch.setattr(
        openrouter_service, "BACKEND_ENV_PATH", Path("nonexistent_env_improve_test")
    )
    monkeypatch.setattr(
        gemini_service, "BACKEND_ENV_PATH", Path("nonexistent_env_improve_test")
    )
    monkeypatch.setenv("SCRAPINGDOG_API_KEY", DUMMY_SCRAPINGDOG_KEY)
    monkeypatch.setenv("OPENROUTER_API_KEY", "")
    monkeypatch.setenv("OPENROUTER_ENABLED", "false")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GEMINI_ENABLED", "false")
    monkeypatch.setenv("AI_PROVIDER", "auto")


def test_aspnet_form_wrapper_extracts_pm_kisan_body_content() -> None:
    pm_kisan_html = """
    <html>
      <head><title>PM-Kisan Samman Nidhi</title></head>
      <body>
        <form id="form1" method="post" action="./">
          <nav><a href="/KnowStatus">Menu Navigation</a></nav>
          <main>
            <h1>PM-KISAN e-KYC Instructions</h1>
            <p>eKYC is MANDATORY for PMKISAN Registered Farmers. OTP Based eKYC is available on PMKISAN Portal.</p>
            <ol>
              <li>Visit pmkisan.gov.in and click the e-KYC option under Farmers Corner.</li>
              <li>Verify OTP or visit your nearest CSC center for biometric e-KYC.</li>
            </ol>
          </main>
          <footer>Copyright NIC</footer>
        </form>
      </body>
    </html>
    """
    extracted = extract_content_from_html(pm_kisan_html)
    assert extracted.title == "PM-Kisan Samman Nidhi"
    assert "eKYC is MANDATORY" in extracted.extracted_text
    assert len(extracted.paragraphs) == 1
    assert len(extracted.instructions) == 2
    assert "Menu Navigation" not in extracted.extracted_text
    assert "Copyright NIC" not in extracted.extracted_text


def test_official_extraction_success_error_empty_and_invalid_url() -> None:
    # 1. Successful official webpage extraction
    ok_transport = httpx.MockTransport(
        lambda _req: httpx.Response(
            200,
            text="<html><head><title>PM-KISAN FAQ</title></head><body><main><p>Use Farmers Corner e-KYC option on the official portal.</p></main></body></html>",
        )
    )
    ok_res = asyncio.run(
        fetch_and_extract_official_page(
            "https://pmkisan.gov.in/faq",
            portal_id="pm_kisan",
            transport=ok_transport,
        )
    )
    assert ok_res.http_status == 200
    assert "Farmers Corner" in ok_res.content.extracted_text

    # 2. Scrapingdog HTTP error (429 / 403 / transient 400 retry)
    transient_attempts = 0

    def transient_handler(_req: httpx.Request) -> httpx.Response:
        nonlocal transient_attempts
        transient_attempts += 1
        if transient_attempts == 1:
            return httpx.Response(
                400,
                json={"message": "Something went wrong please try again!", "status": 400, "success": False},
            )
        return httpx.Response(
            200,
            text="<html><body><main><p>Recovered PM-KISAN e-KYC notice on retry.</p></main></body></html>",
        )

    retried = asyncio.run(
        fetch_and_extract_official_page(
            "https://pmkisan.gov.in/retry-check",
            portal_id="pm_kisan",
            transport=httpx.MockTransport(transient_handler),
        )
    )
    assert transient_attempts == 2
    assert "Recovered PM-KISAN" in retried.content.extracted_text

    with pytest.raises(ScrapingdogServiceError) as exc_403:
        asyncio.run(
            fetch_and_extract_official_page(
                "https://pmkisan.gov.in/forbidden",
                portal_id="pm_kisan",
                transport=httpx.MockTransport(
                    lambda _r: httpx.Response(403, json={"message": "Plan limit"})
                ),
            )
        )
    assert exc_403.value.status_code == 403
    assert DUMMY_SCRAPINGDOG_KEY not in exc_403.value.message

    # 3. Empty webpage content
    with pytest.raises(ScrapingdogServiceError) as exc_empty:
        asyncio.run(
            fetch_and_extract_official_page(
                "https://pmkisan.gov.in/empty",
                portal_id="pm_kisan",
                transport=httpx.MockTransport(lambda _r: httpx.Response(200, text="   \n ")),
            )
        )
    assert exc_empty.value.status_code == 502
    assert "empty" in exc_empty.value.message.lower()

    # 4. Invalid / lookalike source URL rejection before network call
    called = False

    def should_not_run(_r: httpx.Request) -> httpx.Response:
        nonlocal called
        called = True
        return httpx.Response(200, text="bad")

    with pytest.raises(ScrapingdogServiceError) as exc_bad_url:
        asyncio.run(
            fetch_and_extract_official_page(
                "https://pmkisan.gov.in.fake-mirror.example/ekyc",
                portal_id="pm_kisan",
                transport=httpx.MockTransport(should_not_run),
            )
        )
    assert exc_bad_url.value.status_code == 403
    assert called is False


def test_js_only_page_fallback_and_tls_chain_verified_direct_fallback() -> None:
    # 1. JS-only static shell triggers ONE dynamic=true retry cleanly
    dynamic_flags: list[str] = []

    def js_handler(request: httpx.Request) -> httpx.Response:
        dyn = request.url.params.get("dynamic") or "false"
        dynamic_flags.append(dyn)
        if dyn == "false":
            return httpx.Response(
                200,
                text="<html><head><title>Portal</title></head><body><div id='root'></div><script src='/bundle.js'></script></body></html>",
            )
        return httpx.Response(
            200,
            text="<html><head><title>PM-KISAN Portal</title></head><body><main><h1>e-KYC Status Check</h1><p>Click Farmers Corner and select Know Your Status to verify PM-KISAN e-KYC.</p></main></body></html>",
        )

    js_res = asyncio.run(
        fetch_and_extract_official_page(
            "https://pmkisan.gov.in/spa-page",
            portal_id="pm_kisan",
            transport=httpx.MockTransport(js_handler),
        )
    )
    assert dynamic_flags == ["false", "true"]
    assert js_res.dynamic_rendered is True
    assert "Farmers Corner" in js_res.content.extracted_text

    # 2. Incomplete CA chain on Scrapingdog falls back cleanly via strict verified direct TLS
    scrapingdog_ssl_err = httpx.MockTransport(
        lambda _r: httpx.Response(
            400,
            json={
                "success": False,
                "status": 400,
                "error": "ssl_certificate_invalid",
                "message": 'The site could not be reached securely: the certificate chain is incomplete for "pmkisan.gov.in".',
            },
        )
    )
    direct_ok = httpx.MockTransport(
        lambda _r: httpx.Response(
            200,
            text="<html><head><title>PM-Kisan</title></head><body><form id='form1'><main><p>eKYC is MANDATORY for PMKISAN Registered Farmers.</p><ol><li>Open Farmers Corner e-KYC.</li><li>Verify Aadhaar OTP.</li></ol></main></form></body></html>",
        )
    )
    tls_res = asyncio.run(
        fetch_and_extract_official_page(
            "https://pmkisan.gov.in/",
            portal_id="pm_kisan",
            transport=scrapingdog_ssl_err,
            direct_tls_transport=direct_ok,
        )
    )
    assert tls_res.http_status == 200
    assert "eKYC is MANDATORY" in tls_res.content.extracted_text
    assert len(tls_res.content.instructions) == 2


def test_snippet_only_fallback_simple_en_hi_hinglish_and_insufficiency(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # 1. Search-snippet-only fallback keeps partial status and clear plain limitation
    snippet_only = asyncio.run(
        generate_live_rescue_plan(
            RescueRequest(
                question="PM-KISAN e-KYC problem aa raha hai, kahan check karun?",
                language="hinglish",
            ),
            search_transport=httpx.MockTransport(
                lambda _r: httpx.Response(
                    200,
                    json={
                        "organic_results": [
                            {
                                "title": "PM-KISAN e-KYC Notice",
                                "link": "https://pmkisan.gov.in/ekyc-help",
                                "snippet": "Visit Farmers Corner on pmkisan.gov.in and select e-KYC option.",
                                "rank": 1,
                            }
                        ]
                    },
                )
            ),
            scrape_transport=httpx.MockTransport(
                lambda _r: httpx.Response(429, json={"message": "Rate limited"})
            ),
        )
    )
    assert snippet_only.verification_status == "partial"
    assert snippet_only.evidence_status == "snippet_only_evidence"
    assert "preview" in snippet_only.assistant_message.lower()
    assert "EvidenceBundle" not in snippet_only.assistant_message
    assert "Scrapingdog" not in snippet_only.assistant_message

    clear_search_cache()
    clear_scrape_cache()

    # 2. Evidence insufficiency warning with zero steps
    insufficient = asyncio.run(
        generate_live_rescue_plan(
            RescueRequest(question="Unknown portal issue 77777", language="en"),
            search_transport=httpx.MockTransport(
                lambda _r: httpx.Response(200, json={"organic_results": []})
            ),
        )
    )
    assert insufficient.verification_status == "unconfirmed"
    assert insufficient.checklist == []
    assert insufficient.structured_rescue is not None
    assert insufficient.structured_rescue.recommended_steps == []
    assert "insufficient" in insufficient.warning_text.lower() or "never share" in insufficient.warning_text.lower()

    # 3. Simple English and Hindi/Hinglish OpenRouter answers capped at <= 4 steps, zero jargon
    monkeypatch.setenv("OPENROUTER_API_KEY", DUMMY_OPENROUTER_KEY)
    monkeypatch.delenv("OPENROUTER_ENABLED", raising=False)

    def simple_openrouter_mock(lang_tag: str):
        def _fn(_m: str, _s: str, _u: str):
            payload = {
                "problem_understanding": (
                    "PM-KISAN e-KYC चेक करने के लिए आपको पोर्टल पर जाना होगा।"
                    if lang_tag == "hi"
                    else "You need to verify your PM-KISAN e-KYC status on the official Farmers Corner."
                ),
                "likely_cause": None,
                "solution_steps": [
                    {
                        "title": f"Step {idx}",
                        "description": f"Action {idx} on PM-KISAN portal.",
                        "mobile_text": f"Action {idx}",
                    }
                    for idx in range(1, 6)  # 5 steps -> trimmed cleanly to 4
                ],
                "required_documents": [],
                "checklist": ["Step 1", "Step 2"],
                "cited_urls": ["https://pmkisan.gov.in/ekyc"],
                "warnings": ["Never share Aadhaar OTP or bank PIN."],
                "limitations": [],
                "evidence_confidence": "supported",
                "explanation_heading": "Simple Answer",
                "assistant_summary": (
                    "आधिकारिक PM-KISAN वेबसाइट के Farmers Corner में जाकर e-KYC स्थिति जांचें।"
                    if lang_tag == "hi"
                    else "Open PM-KISAN Farmers Corner, complete OTP or biometric e-KYC, and check your status."
                ),
            }
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        finish_reason="stop",
                        message=SimpleNamespace(content=json.dumps(payload)),
                    )
                ]
            )

        return _fn

    for req_lang, q_text in (
        ("en", "Where do I check PM-KISAN e-KYC?"),
        ("hi", "पीएम-किसान ई-केवाईसी कहां जांचें?"),
    ):
        clear_search_cache()
        clear_scrape_cache()
        res = asyncio.run(
            generate_live_rescue_plan(
                RescueRequest(question=q_text, language=req_lang),
                search_transport=httpx.MockTransport(
                    lambda _r: httpx.Response(
                        200,
                        json={
                            "organic_results": [
                                {
                                    "title": "PM-KISAN",
                                    "link": "https://pmkisan.gov.in/ekyc",
                                    "snippet": "Complete e-KYC via Farmers Corner.",
                                    "rank": 1,
                                }
                            ]
                        },
                    )
                ),
                scrape_transport=httpx.MockTransport(
                    lambda _r: httpx.Response(
                        200,
                        text="<html><body><form id='form1'><main><p>Complete PM-KISAN e-KYC using OTP on Farmers Corner or at CSC center.</p></main></form></body></html>",
                    )
                ),
                openrouter_generate_fn=simple_openrouter_mock(req_lang),
            )
        )
        assert res.verification_status == "supported"
        assert len(res.checklist) <= 4
        assert res.structured_rescue is not None
        assert len(res.structured_rescue.recommended_steps) <= 4
        assert "Scrapingdog" not in res.assistant_message
        assert "OpenRouter" not in res.assistant_message
