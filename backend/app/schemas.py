from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


class ExtractedIngredient(BaseModel):
    @field_validator("amount", mode="before")
    @classmethod
    def normalize_amount(cls, value):
        if value is None:
            return "unspecified"
        if isinstance(value, str) and not value.strip():
            return "unspecified"
        return value

    item: str = Field(..., description="Ingredient name")
    amount: str = Field(
        default="unspecified",
        description="Exact quantity from transcript, or 'unspecified' if not stated",
    )
    note: Optional[str] = Field(default=None, description="Preparation or contextual note")
    source_excerpt: str = Field(
        default="", description="Exact quote from the source transcript"
    )
    source_start: Optional[int] = Field(default=None, ge=0)
    source_end: Optional[int] = Field(default=None, ge=0)
    is_ambiguous: bool = Field(
        default=False, description="True if the amount or descriptor is intuitive/imprecise"
    )


class ExtractedStep(BaseModel):
    title: str = "Cooking step"

    @field_validator("title", mode="before")
    @classmethod
    def normalize_title(cls, value):
        if value is None:
            return "Cooking step"
        if isinstance(value, str) and not value.strip():
            return "Cooking step"
        return value

    instruction: str
    source_excerpt: str = ""
    source_start: Optional[int] = Field(default=None, ge=0)
    source_end: Optional[int] = Field(default=None, ge=0)
    is_ambiguous: bool = False


class ClarificationQuestion(BaseModel):
    id: str
    phrase: str = Field(..., description="Exact ambiguous phrase from the transcript")
    question: str = Field(..., description="Contextual question for the storyteller/user")
    category: Literal["measurement", "timing", "technique", "sensory_cue", "other"] = "other"
    reason: str = Field(
        default="", description="Why this phrase needs clarification before finalizing"
    )
    resolved_answer: Optional[str] = None
    is_resolved: bool = False


class CulturalNote(BaseModel):
    category: Literal["technique", "memory", "sensory_cue", "context"]
    content: str
    source_excerpt: str = ""
    source_start: Optional[int] = Field(default=None, ge=0)
    source_end: Optional[int] = Field(default=None, ge=0)
    provenance: Literal["transcript_supported", "ai_suggestion"] = "transcript_supported"


class VerificationIssue(BaseModel):
    severity: Literal["warning", "error"]
    field: str
    message: str
    source_excerpt: str = ""


class VerificationResult(BaseModel):
    status: Literal["verified", "needs_clarification", "issues_found", "unverified"]
    label: str
    summary: str
    issues: list[VerificationIssue] = Field(default_factory=list)


class AnalyzeRequest(BaseModel):
    transcript: str = Field(..., min_length=10, description="Hindi, Hinglish, or English recipe transcript")
    title: Optional[str] = None
    storyteller: Optional[str] = None
    region: Optional[str] = None
    collection: Optional[str] = None


class AnalyzeResponse(BaseModel):
    mode: Literal["live_bedrock", "live_ollama"] = "live_bedrock"
    model_id: str
    aws_region: str
    ingredients: list[ExtractedIngredient]
    steps: list[ExtractedStep]
    clarification_questions: list[ClarificationQuestion]
    cultural_notes: list[CulturalNote]
    unresolved_ambiguities: list[str] = Field(default_factory=list)
    verification: Optional[VerificationResult] = None


class ClarificationAnswer(BaseModel):
    id: str
    phrase: str
    question: str
    answer: str = ""


class GenerateRequest(BaseModel):
    transcript: str = Field(..., min_length=10)
    title: Optional[str] = None
    storyteller: Optional[str] = None
    region: Optional[str] = None
    collection: Optional[str] = "Winter Warmers"
    clarifications: list[ClarificationAnswer] = Field(default_factory=list)


class GenerateResponse(BaseModel):
    mode: Literal["live_bedrock", "live_ollama"] = "live_bedrock"
    model_id: str
    aws_region: str
    title: str
    subtitle: str
    storyteller: str
    region: str
    collection: str
    transcript: str
    ingredients: list[ExtractedIngredient]
    steps: list[ExtractedStep]
    tips: list[str]
    cultural_notes: list[CulturalNote]
    andaaz_clarifications: list[ClarificationQuestion]
    unresolved_ambiguities: list[str]
    verification: VerificationResult


class HealthResponse(BaseModel):
    status: str
    service: str
    aws_region: str
    bedrock_model_id: str
    strands_installed: bool
    bedrock_configured: bool
    message: str
