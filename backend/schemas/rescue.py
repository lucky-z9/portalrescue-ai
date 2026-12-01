from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

from schemas.evidence import EvidenceBundle

LanguageCode = Literal["en", "hi", "hinglish"]
VerificationStatus = Literal["supported", "preview", "partial", "unconfirmed", "error"]
TimelineStepStatus = Literal["done", "active", "pending", "error"]
RescueMode = Literal["demo", "live_evidence_only", "live_ai"]
SourceEvidenceKind = Literal["full_webpage", "search_snippet", "failed_extraction"]
EvidenceStatusLabel = Literal[
    "Official information extracted",
    "Official search snippet only",
    "Insufficient evidence",
    "Conflicting official information",
    "Source unavailable",
]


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


class ProblemIdentifiedSchema(BaseModel):
    portal_name: Optional[str] = None
    portal_id: Optional[str] = None
    portal_support_tier: Literal["mvp_supported", "planned", "unknown"] = "unknown"
    service_name: Optional[str] = None
    troubleshooting_category: Optional[str] = None
    reported_issue: str
    error_code: Optional[str] = None
    short_explanation: str
    missing_information: list[str] = Field(default_factory=list)
    evidence_addresses_problem: bool = False


class EvidenceSummarySchema(BaseModel):
    what_sources_confirm: str
    ai_overview_summary: Optional[str] = None
    evidence_source_kind: Literal[
        "extracted_webpage", "search_snippet", "mixed", "demo_sample", "none"
    ]
    extracted_page_count: int = 0
    snippet_count: int = 0
    failed_count: int = 0
    duplicate_sources_removed: int = 0
    rejected_unapproved_urls_count: int = 0
    homepage_only_warning: Optional[str] = None
    conflicting_information_detected: bool = False
    conflict_notes: list[str] = Field(default_factory=list)
    source_references: list[str] = Field(default_factory=list)


class RecommendedStepSchema(BaseModel):
    step_number: int
    title: str
    instruction: str
    mobile_text: str
    supporting_source_title: str
    supporting_source_url: str
    evidence_type: Literal["full_webpage", "search_snippet", "demo_sample"]


class GroundedRequirementSchema(BaseModel):
    requirement: str
    requirement_type: Literal["document", "condition"] = "condition"
    supporting_source_title: str
    supporting_source_url: str
    evidence_type: Literal["full_webpage", "search_snippet", "demo_sample"] = "full_webpage"


class RequiredDocumentsConditionsSchema(BaseModel):
    has_confirmed_requirements: bool = False
    items: list[GroundedRequirementSchema] = Field(default_factory=list)
    status_note: str


class WarningsPrecautionsSchema(BaseModel):
    items: list[str] = Field(default_factory=list)
    sensitive_data_never_requested_note: str


class EvidenceStatusSchema(BaseModel):
    code: str
    label: EvidenceStatusLabel
    detail: str
    clarification_needed: bool = False
    clarification_questions: list[str] = Field(default_factory=list)


class StructuredRescueSchema(BaseModel):
    problem_identified: ProblemIdentifiedSchema
    evidence_summary: EvidenceSummarySchema
    recommended_steps: list[RecommendedStepSchema] = Field(default_factory=list)
    required_documents_or_conditions: RequiredDocumentsConditionsSchema
    warnings_and_precautions: WarningsPrecautionsSchema
    evidence_status: EvidenceStatusSchema


class RescueResponse(BaseModel):
    """Structured response payload returned by POST /api/rescue."""

    mode: RescueMode = "demo"
    demo_mode: bool = False
    demo_notice: str = "LIVE VERIFICATION"
    gemini_enabled: bool = False
    openrouter_enabled: bool = False
    ai_provider: Optional[Literal["openrouter", "gemini", "none"]] = None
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
    structured_rescue: Optional[StructuredRescueSchema] = None
