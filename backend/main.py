import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from schemas.evidence import EvidenceBundle, EvidencePipelineRequest
from schemas.extraction import (
    OfficialPageExtractRequest,
    OfficialPageExtractResponse,
)
from schemas.portal_health import PortalHealthResponse
from schemas.rescue import RescueRequest, RescueResponse
from schemas.scrapingdog import ScrapingdogSearchRequest, ScrapingdogSearchResponse
from services.evidence_pipeline import build_evidence_bundle
from services.gemini_service import GeminiServiceError
from services.official_page_service import fetch_and_extract_official_page
from services.portal_health_service import check_all_portals
from services.rescue_service import generate_live_rescue_plan
from services.scrapingdog_service import ScrapingdogServiceError, search_google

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
    Handle rescue guidance requests via the full Scrapingdog -> Evidence Pipeline -> Gemini flow,
    or explicit DEMO MODE when payload.demo_mode=True.
    """
    try:
        return await generate_live_rescue_plan(payload)
    except (GeminiServiceError, ScrapingdogServiceError) as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from None


@app.get("/api/portal-health", response_model=PortalHealthResponse)
async def portal_health_endpoint() -> PortalHealthResponse:
    """Check HTTP reachability for the four predefined official portals."""
    return await check_all_portals()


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
