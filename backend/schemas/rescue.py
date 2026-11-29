from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

LanguageCode = Literal["en", "hi", "hinglish"]
VerificationStatus = Literal["preview", "partial", "unconfirmed", "error"]
TimelineStepStatus = Literal["done", "active", "pending", "error"]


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


class RescueResponse(BaseModel):
    """Structured response payload returned by POST /api/rescue."""

    demo_mode: bool = True
    demo_notice: str = "DEMO MODE — NOT LIVE"
    is_sample_match: bool
    query: str
    detected_language: LanguageCode
    response_language: LanguageCode
    verification_status: VerificationStatus
    verification_label: str
    title: str
    explanation_heading: str
    explanation: str
    assistant_message: str
    timeline_timestamp: str
    timeline_steps: list[TimelineStepSchema]
    checklist: list[ChecklistStepSchema]
    required_details: str
    warning_text: str
    sources: list[OfficialSourceSchema]
