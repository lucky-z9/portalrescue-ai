from typing import Literal, Optional

from pydantic import BaseModel, Field

ServiceUpdateCategory = Literal[
    "scholarship",
    "payments",
    "access",
    "farmer",
    "announcements",
]

ServiceUpdateSourceType = Literal[
    "official_notice",
    "news_report",
    "other_public_source",
]

ServiceUpdatesCacheStatus = Literal["fresh", "cached", "partial_warnings"]


class ServiceUpdateItem(BaseModel):
    """Single validated, deduplicated live service update or official announcement."""

    id: str
    headline: str
    summary: str = ""
    original_source_url: str
    normalized_domain: Optional[str] = None
    source_name: str
    source_type: ServiceUpdateSourceType
    portal_id: Optional[str] = None
    portal_name: str
    category: ServiceUpdateCategory
    publication_date: Optional[str] = None
    event_date: Optional[str] = None
    thumbnail_url: Optional[str] = None
    authors: list[str] = Field(default_factory=list)
    workspace_query: str


class ServiceUpdatesResponse(BaseModel):
    """Structured response payload for GET /api/service-updates."""

    items: list[ServiceUpdateItem] = Field(default_factory=list)
    total: int = 0
    fetched_at: str
    cache_status: ServiceUpdatesCacheStatus = "fresh"
    warnings: list[str] = Field(default_factory=list)
    rejected_unapproved_urls_count: int = 0
    duplicate_items_removed: int = 0
    credit_info: dict[str, str] = Field(default_factory=dict)
