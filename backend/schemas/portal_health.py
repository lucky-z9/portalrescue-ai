from typing import Literal, Optional

from pydantic import BaseModel

PortalHealthStatus = Literal[
    "Reachable",
    "Unreachable",
    "Unable to Verify",
    "Not Checked",
]


class PortalHealthItem(BaseModel):
    """Reachability result for a single predefined official portal."""

    id: str
    name: str
    url: str
    domain: str
    http_status: Optional[int] = None
    status: PortalHealthStatus
    checked_at: Optional[str] = None
    response_time_ms: Optional[int] = None
    detail: str


class PortalHealthResponse(BaseModel):
    """Response payload for GET /api/portal-health."""

    checked_at: str
    note: str
    portals: list[PortalHealthItem]
