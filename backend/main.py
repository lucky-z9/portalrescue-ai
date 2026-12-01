import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from schemas.evidence import EvidenceBundle, EvidencePipelineRequest
from schemas.extraction import (
    OfficialPageExtractRequest,
    OfficialPageExtractResponse,
)
from schemas.portal_health import PortalHealthResponse
from schemas.rescue import RescueRequest, RescueResponse
from schemas.scrapingdog import ScrapingdogSearchRequest, ScrapingdogSearchResponse
from schemas.service_updates import ServiceUpdatesResponse
from services.evidence_pipeline import build_evidence_bundle
from services.gemini_service import GeminiServiceError
from services.official_page_service import fetch_and_extract_official_page
from services.openrouter_service import OpenRouterServiceError, run_openrouter_chat_check
from services.portal_health_service import check_all_portals
from services.rescue_service import generate_live_rescue_plan
from services.scrapingdog_service import ScrapingdogServiceError, search_google
from services.service_updates_service import get_live_service_updates

load_dotenv(dotenv_path=Path(__file__).resolve().parent / ".env", override=False)

DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:5175",
    "http://127.0.0.1:5175",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]
LOCALHOST_ORIGIN_REGEX = r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"


def get_allowed_origins() -> list[str]:
    """Read comma-separated CORS origins from env, defaulting to common local Vite ports."""
    raw = os.getenv("FRONTEND_ORIGINS", "")
    parsed = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return parsed if parsed else DEFAULT_ORIGINS


def get_allowed_origin_regex() -> str | None:
    """Allow any local dev port on localhost/127.0.0.1 unless FRONTEND_ORIGINS overrides it."""
    if os.getenv("FRONTEND_ORIGINS", "").strip():
        return None
    return LOCALHOST_ORIGIN_REGEX


app = FastAPI(
    title="PortalRescue AI Backend",
    description="Backend API service for PortalRescue AI.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_origin_regex=get_allowed_origin_regex(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict[str, str]:
    """Return basic service liveness status without external API checks."""
    return {
        "status": "ok",
        "service": "portalrescue-ai-backend",
        "version": "0.1.0",
    }


@app.post("/api/rescue", response_model=RescueResponse)
async def rescue_endpoint(payload: RescueRequest) -> RescueResponse:
    """
    Handle rescue guidance requests via the full Scrapingdog + Google AI Overview ->
    Evidence Pipeline -> OpenRouter / Gemini flow,
    or explicit DEMO MODE when payload.demo_mode=True.
    """
    try:
        return await generate_live_rescue_plan(payload)
    except (OpenRouterServiceError, GeminiServiceError, ScrapingdogServiceError) as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from None


class OpenRouterTestRequest(BaseModel):
    prompt: str = Field(
        default="Reply in one sentence confirming OpenRouter connectivity for PortalRescue AI.",
        max_length=2000,
    )
    model: Optional[str] = Field(
        default=None,
        description="Optional OpenRouter model slug (e.g. openai/gpt-4o-mini, anthropic/claude-3.5-sonnet).",
    )


class OpenRouterTestResponse(BaseModel):
    provider: str = "openrouter"
    model_used: str
    reply: str


@app.post("/api/ai/openrouter/test", response_model=OpenRouterTestResponse)
async def openrouter_test_endpoint(
    payload: OpenRouterTestRequest = OpenRouterTestRequest(),
) -> OpenRouterTestResponse:
    """
    Verify one end-to-end OpenRouter request without exposing OPENROUTER_API_KEY.
    """
    try:
        reply, model_used = await run_openrouter_chat_check(
            payload.prompt,
            model_name=payload.model,
        )
        return OpenRouterTestResponse(model_used=model_used, reply=reply)
    except OpenRouterServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from None


@app.get("/api/portal-health", response_model=PortalHealthResponse)
async def portal_health_endpoint(
    refresh: bool = Query(default=False),
) -> PortalHealthResponse:
    """Check homepage reachability for the six predefined official portals (Direct + Scrapingdog)."""
    return await check_all_portals(use_cache=not refresh)


@app.get("/api/service-updates", response_model=ServiceUpdatesResponse)
async def service_updates_endpoint(
    portal: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    source_type: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None, max_length=300),
    language: str = Query(default="en", max_length=10),
    refresh: bool = Query(default=False),
) -> ServiceUpdatesResponse:
    """
    Fetch live government service announcements and news updates via Scrapingdog
    Google Search and Google News API v2 with strict official-domain classification.
    """
    try:
        return await get_live_service_updates(
            portal=portal,
            category=category,
            source_type=source_type,
            q=q,
            language=language,
            refresh=refresh,
        )
    except ScrapingdogServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from None


@app.post("/api/search/test", response_model=ScrapingdogSearchResponse)
async def scrapingdog_search_test_endpoint(
    payload: ScrapingdogSearchRequest = ScrapingdogSearchRequest(),
) -> ScrapingdogSearchResponse:
    """
    Test Scrapingdog Google Search integration safely without exposing credentials.
    Defaults to the NSP Error 904 query with standard non-deep Google Search params.
    """
    try:
        return await search_google(
            query=payload.query,
            portal_id=payload.portal_id,
            page=payload.page,
        )
    except ScrapingdogServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from None


@app.post("/api/extract/test", response_model=OfficialPageExtractResponse)
async def official_page_extract_test_endpoint(
    payload: OfficialPageExtractRequest,
) -> OfficialPageExtractResponse:
    """
    Fetch and extract content from an allowlisted official URL via Scrapingdog
    without exposing API credentials.
    """
    try:
        return await fetch_and_extract_official_page(
            payload.url,
            portal_id=payload.portal_id,
            dynamic=payload.dynamic,
            search_snippet=payload.search_snippet,
        )
    except ScrapingdogServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from None


@app.post("/api/evidence/test", response_model=EvidenceBundle)
async def evidence_pipeline_test_endpoint(
    payload: EvidencePipelineRequest,
) -> EvidenceBundle:
    """
    Run the complete Scrapingdog search -> domain validation -> extraction evidence
    pipeline without Gemini synthesis or exposing API credentials.
    """
    return await build_evidence_bundle(
        payload.question,
        portal_id=payload.portal_id,
        max_pages=payload.max_pages,
        dynamic=payload.dynamic,
    )
