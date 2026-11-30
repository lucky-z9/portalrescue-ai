from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

from schemas.evidence import EvidenceBundle

LanguageCode = Literal["en", "hi", "hinglish"]
VerificationStatus = Literal["supported", "preview", "partial", "unconfirmed", "error"]
TimelineStepStatus = Literal["done", "active", "pending", "error"]
RescueMode = Literal["demo", "live_evidence_only", "live_ai"]
SourceEvidenceKind = Literal["full_webpage", "search_snippet", "failed_extraction"]


class RescueRequest(BaseModel):
    """Request payload for POST /api/rescue."""

    question: str = Field(
        ...,
        max_length=2000,
        description="Citizen's portal problem in English, Hindi, or Hinglish.",
    )
    language: Optional[LanguageCode] = Field(
        default=None,
        description="Optional preferred response language.",
    )
    demo_mode: bool = Field(
        default=False,
        description="Set true explicitly to request offline DEMO MODE preview responses.",
    )

    @field_validator("question")
    @classmethod
    def question_must_not_be_empty(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("Please enter a question describing your portal issue.")
        return trimmed


class TimelineStepSchema(BaseModel):
    id: str
    title: str
    detail: str
    is_mono_detail: bool = False
    status: TimelineStepStatus


class ChecklistStepSchema(BaseModel):
    id: str
    title: str
    description: str
    mobile_text: str


class OfficialSourceSchema(BaseModel):
    title: str
    domain: str
    url: str
    meta: str
    mobile_meta: str
    evidence_type: Optional[SourceEvidenceKind] = None
    extraction_status: Optional[str] = None
    snippet: Optional[str] = None
    extracted_content: Optional[str] = None
    publication_date: Optional[str] = None
    headings: list[str] = Field(default_factory=list)
    instructions: list[str] = Field(default_factory=list)
    failure_reason: Optional[str] = None


class RescueResponse(BaseModel):
    """Structured response payload returned by POST /api/rescue."""

    mode: RescueMode = "demo"
    demo_mode: bool = False
    demo_notice: str = "LIVE VERIFICATION"
    gemini_enabled: bool = False
    evidence_only: bool = False
    ai_status_notice: Optional[str] = None
    is_sample_match: bool = False
    query: str
    detected_portal: Optional[str] = None
    detected_error_code: Optional[str] = None
    detected_language: LanguageCode
    response_language: LanguageCode
    verification_status: VerificationStatus
    verification_label: str
    title: str
    explanation_heading: str
    explanation: str
    likely_cause: Optional[str] = None
    assistant_message: str
    timeline_timestamp: str
    timeline_steps: list[TimelineStepSchema]
    checklist: list[ChecklistStepSchema]
    required_details: str
    warning_text: str
    limitations: list[str] = Field(default_factory=list)
    model_used: Optional[str] = None
    evidence_status: Optional[str] = None
    evidence_bundle: Optional[EvidenceBundle] = None
    sources: list[OfficialSourceSchema]
