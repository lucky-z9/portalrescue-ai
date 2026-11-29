import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from schemas.portal_health import PortalHealthResponse
from schemas.rescue import RescueRequest, RescueResponse
from services.portal_health_service import check_all_portals
from services.rescue_service import generate_rescue_plan

load_dotenv()

DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


def get_allowed_origins() -> list[str]:
    """Read comma-separated CORS origins from env, defaulting to local Vite dev server."""
    raw = os.getenv("FRONTEND_ORIGINS", "")
    parsed = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return parsed if parsed else DEFAULT_ORIGINS


app = FastAPI(
    title="PortalRescue AI Backend",
    description="Backend API service for PortalRescue AI.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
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
def rescue_endpoint(payload: RescueRequest) -> RescueResponse:
    """Handle rescue guidance requests using modular DEMO MODE service."""
    return generate_rescue_plan(payload)


@app.get("/api/portal-health", response_model=PortalHealthResponse)
async def portal_health_endpoint() -> PortalHealthResponse:
    """Check HTTP reachability for the four predefined official portals."""
    return await check_all_portals()
