from typing import Optional

from pydantic import BaseModel, Field, field_validator

DEFAULT_SCRAPINGDOG_TEST_QUERY = 'site:scholarships.gov.in "Error 904" AadhaarFaceRD'


class ScrapingdogSearchRequest(BaseModel):
    """Request payload for testing Scrapingdog Google Search."""

    query: str = Field(
        default=DEFAULT_SCRAPINGDOG_TEST_QUERY,
        max_length=500,
        description="Search query string.",
    )
    portal_id: Optional[str] = Field(
        default="nsp",
        description="Optional portal ID from Portal Registry to scope URL validation.",
    )
    page: int = Field(
        default=0,
        ge=0,
        le=10,
        description="Zero-based Google search page index.",
    )

    @field_validator("query")
    @classmethod
    def query_must_not_be_empty(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("Search query must not be empty.")
        return trimmed


class ScrapingdogSearchResultItem(BaseModel):
    """Normalized and domain-validated organic Google Search result."""

    title: str
    link: str
    snippet: str = ""
    source: Optional[str] = None
    rank: Optional[int] = None
    matched_portal_id: Optional[str] = None
    normalized_domain: Optional[str] = None


class ScrapingdogSearchResponse(BaseModel):
    """Structured response from Scrapingdog Google Search without exposing secrets."""

    query: str
    country: str = "in"
    domain: str = "google.co.in"
    language: str = "en"
    page: int = 0
    advance_search: bool = False
    deep_scrape: bool = False
    cached: bool = False
    http_status: int
    total_organic_count: int
    validated_count: int
    rejected_count: int
    credit_info: dict[str, str] = Field(default_factory=dict)
    results: list[ScrapingdogSearchResultItem] = Field(default_factory=list)
