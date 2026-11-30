from typing import Literal, Optional

from pydantic import BaseModel, Field

GeminiConfidence = Literal["supported", "partial", "unconfirmed"]


class GeminiSolutionStep(BaseModel):
    """Actionable step grounded in retrieved official evidence."""

    title: str
    description: str
    mobile_text: str


class GeminiRescuePlan(BaseModel):
    """
    Validated structured JSON schema returned by Gemini grounded synthesis.
    All fields must be supported by the supplied EvidenceBundle.
    """

    problem_understanding: str
    likely_cause: Optional[str] = None
    solution_steps: list[GeminiSolutionStep] = Field(default_factory=list)
    required_documents: list[str] = Field(default_factory=list)
    checklist: list[str] = Field(default_factory=list)
    cited_urls: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    evidence_confidence: GeminiConfidence
    explanation_heading: str
    assistant_summary: str
