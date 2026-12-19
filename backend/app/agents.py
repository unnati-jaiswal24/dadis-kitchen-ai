"""AWS Strands Agents + Amazon Bedrock workflow for Dadi's Kitchen AI.

Pipeline:
Transcript -> Recipe Extraction -> Andaaz Decoder (Ambiguity Detection)
           -> Cultural Context -> [User Clarification] -> Generation -> Verification

This module NEVER silently substitutes mock responses when Bedrock fails.
If Strands or AWS credentials/Bedrock access are unavailable, explicit errors are raised.
"""

from __future__ import annotations

import json
import re
from typing import Any

from .config import Settings
from .schemas import (
    AnalyzeResponse,
    ClarificationAnswer,
    ClarificationQuestion,
    CulturalNote,
    ExtractedIngredient,
    ExtractedStep,
    GenerateResponse,
    VerificationIssue,
    VerificationResult,
)

# Common Hindi / Hinglish / English intuitive cooking phrases for deterministic guardrails
AMBIGUOUS_PATTERNS: list[tuple[str, str, str]] = [
    (r"\bthod[aei]\s*sa\b|\bthodi\s*si\b", "measurement", "Intuitive small quantity ('thoda sa')"),
    (r"\bandaaz[ae]?\s*se\b|\bandaaz[ei]?\b", "measurement", "Estimated by intuition ('andaaze se')"),
    (r"\bswad\s*anusar\b|\bto\s*taste\b|\bhisab\s*se\b", "measurement", "Quantity left to personal taste"),
    (r"\bgenerous\s+(?:spoon|pinch|handful|splash|dollop)\b|\bpinch\s+of\b|\bhandful\s+of\b", "measurement", "Non-standardized utensil or hand measurement"),
    (r"\bjab\s+tak\s+(?:achhe\s+se\s+)?bhun\s+jaay?e\b", "sensory_cue", "Sensory doneness cue ('jab tak achhe se bhun jaaye')"),
    (r"\bjab\s+tak\s+khushboo\s+(?:aa|aane)\b|\buntil\s+(?:it\s+)?smells?\s+right\b|\buntil\s+fragrant\b", "sensory_cue", "Aroma-based doneness cue"),
    (r"\bjab\s+tak\s+(?:pak|gal|gaadha)\s+jaay?e\b|\buntil\s+(?:done|thick|soft|ready)\b", "timing", "Open-ended cooking duration"),
    (r"\bmutthi\s*bhar\b|\bchutki\s*bhar\b|\bek\s+karchi\b", "measurement", "Traditional hand/ladle measure"),
]

# Simple unit regex for detecting numeric measurements invented without source support
MEASUREMENT_RE = re.compile(
    r"\b\d+(?:[./]\d+)?\s*(?:cups?|tbsp|tsp|tablespoons?|teaspoons?|grams?|g|kg|ml|l|litres?|liters?|oz|ounces?)\b",
    re.IGNORECASE,
)


def is_strands_installed() -> bool:
    try:
        import strands  # noqa: F401
        from strands.models import BedrockModel  # noqa: F401

        return True
    except ImportError:
        return False


def detect_hinglish_ambiguities(transcript: str) -> list[ClarificationQuestion]:
    """Deterministic helper that flags common ambiguous phrases in Hindi/Hinglish/English."""
    found: list[ClarificationQuestion] = []
    seen: set[str] = set()

    for idx, (pattern, category, reason) in enumerate(AMBIGUOUS_PATTERNS, start=1):
        for match in re.finditer(pattern, transcript, flags=re.IGNORECASE):
            phrase = match.group(0).strip()
            key = phrase.lower()
            if key in seen:
                continue
            seen.add(key)
            found.append(
                ClarificationQuestion(
                    id=f"amb-{idx}-{len(found) + 1}",
                    phrase=phrase,
                    question=f"What does '{phrase}' translate to in your kitchen (exact measure, time, or visual cue)?",
                    category=category,  # type: ignore[arg-type]
                    reason=reason,
                    is_resolved=False,
                )
            )
    return found


def audit_recipe_faithfulness(
    transcript: str,
    ingredients: list[ExtractedIngredient],
    clarifications: list[ClarificationAnswer] | None = None,
) -> VerificationResult:
    """Deterministic verifier checking for unsupported numeric quantities & unresolved items."""
    clarifications = clarifications or []
    combined_source = transcript.lower() + "\n" + "\n".join(
        c.answer.lower() for c in clarifications if c.answer and c.answer.strip()
    )

    issues: list[VerificationIssue] = []

    for ing in ingredients:
        amount = (ing.amount or "").strip()
        if not amount or amount.lower() == "unspecified":
            issues.append(
                VerificationIssue(
                    severity="warning",
                    field=f"ingredient:{ing.item}",
                    message=f"Quantity for '{ing.item}' is unspecified in the source transcript and clarifications.",
                    source_excerpt=ing.source_excerpt,
                )
            )
            continue

        # Check if a numeric measurement appears in the generated amount but nowhere in source/clarifications
        for m in MEASUREMENT_RE.finditer(amount):
            token = m.group(0).lower()
            num_only = re.match(r"\d+(?:[./]\d+)?", token)
            num_str = num_only.group(0) if num_only else token
            if token not in combined_source and num_str not in combined_source:
                issues.append(
                    VerificationIssue(
                        severity="error",
                        field=f"ingredient:{ing.item}",
                        message=(
                            f"Unsupported measurement '{m.group(0)}' for '{ing.item}'. "
                            "This number does not appear in the transcript or user clarifications."
                        ),
                        source_excerpt=ing.source_excerpt,
                    )
                )

    unresolved_count = sum(1 for c in clarifications if not (c.answer or "").strip())

    has_errors = any(i.severity == "error" for i in issues)
    if has_errors:
        return VerificationResult(
            status="issues_found",
            label="Issues Found — Review Required",
            summary="One or more generated measurements could not be traced to the source transcript or clarifications.",
            issues=issues,
        )
    if unresolved_count > 0 or any(i.severity == "warning" for i in issues):
        return VerificationResult(
            status="needs_clarification",
            label="Needs Clarification",
            summary="The recipe is faithful to the transcript, but some measurements or cues remain unresolved.",
            issues=issues,
        )

    return VerificationResult(
        status="verified",
        label="Verified Against Source",
        summary="Extracted ingredients and measurements are consistent with the transcript and provided clarifications.",
        issues=issues,
    )


def _create_bedrock_agent(settings: Settings, system_prompt: str) -> Any:
    """Create a Strands Agent configured with Amazon Bedrock using the standard AWS credential chain."""
    try:
        from strands import Agent
        from strands.models import BedrockModel
    except ImportError as exc:
        raise RuntimeError(
            "strands-agents SDK is not installed. Run `pip install -r requirements.txt` inside backend/."
        ) from exc

    model = BedrockModel(
        model_id=settings.bedrock_model_id,
        region_name=settings.aws_region,
    )
    return Agent(model=model, system_prompt=system_prompt)


def _extract_json(text: str) -> dict[str, Any]:
    """Parse JSON from an LLM response, stripping markdown code fences if present."""
    cleaned = text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise ValueError(f"Agent returned invalid JSON: {exc}") from exc


def _call_agent_json(settings: Settings, system_prompt: str, user_prompt: str) -> dict[str, Any]:
    agent = _create_bedrock_agent(settings, system_prompt)
    result = agent(user_prompt)
    return _extract_json(str(result))


EXTRACTION_SYSTEM_PROMPT = """You are the Recipe Extraction Agent for Dadi's Kitchen AI.
Extract ingredients, measurements, preparation steps, and cooking instructions from Hindi, Hinglish, or English transcripts.
Strict rules:
- Preserve exact source excerpts for every ingredient and step.
- NEVER invent exact quantities. If a quantity is not stated, set "amount" to "unspecified".
- Mark "is_ambiguous": true when an amount or instruction uses intuitive phrasing (e.g., "thoda sa", "andaaze se", "jab tak achhe se bhun jaaye").
- Return ONLY valid JSON matching:
{
  "ingredients": [{"item": "...", "amount": "...", "note": "...", "source_excerpt": "...", "is_ambiguous": false}],
  "steps": [{"title": "...", "instruction": "...", "source_excerpt": "...", "is_ambiguous": false}]
}"""

ANDAAZ_SYSTEM_PROMPT = """You are the Andaaz Decoder Agent for Dadi's Kitchen AI.
Identify ambiguous measurements, timing, techniques, and sensory cues in Hindi, Hinglish, or English recipe transcripts.
Strict rules:
- Dynamically generate contextual clarification questions grounded in exact phrases from the transcript.
- NEVER invent exact quantities or assume answers.
- Return ONLY valid JSON matching:
{
  "clarification_questions": [
    {"id": "q1", "phrase": "...", "question": "...", "category": "measurement|timing|technique|sensory_cue|other", "reason": "..."}
  ],
  "unresolved_ambiguities": ["..."]
}"""

CULTURAL_SYSTEM_PROMPT = """You are the Cultural Context Agent for Dadi's Kitchen AI.
Extract ONLY traditional techniques, family memories, and sensory cooking cues explicitly present in the transcript.
Strict rules:
- Do NOT invent cultural history, stories, or regional claims not supported by the text.
- Preserve exact source excerpts.
- Return ONLY valid JSON matching:
{
  "cultural_notes": [{"category": "technique|memory|sensory_cue|context", "content": "...", "source_excerpt": "..."}],
  "tips": ["..."]
}"""

VERIFICATION_SYSTEM_PROMPT = """You are the Verification Agent for Dadi's Kitchen AI.
Validate whether the extracted recipe is faithful to the original transcript and user clarifications.
Strict rules:
- Flag any unsupported ingredients, invented quantities, or invented instructions.
- Be honest and conservative: never return "verified" if ambiguities remain unresolved.
- Return ONLY valid JSON matching:
{
  "status": "verified|needs_clarification|issues_found|unverified",
  "label": "...",
  "summary": "...",
  "issues": [{"severity": "warning|error", "field": "...", "message": "...", "source_excerpt": "..."}]
}"""


def analyze_transcript(settings: Settings, transcript: str) -> AnalyzeResponse:
    """Run Extraction + Andaaz Decoder + Cultural Context agents on a transcript."""
    extraction_data = _call_agent_json(
        settings, EXTRACTION_SYSTEM_PROMPT, f"Transcript:\n{transcript}"
    )
    andaaz_data = _call_agent_json(
        settings, ANDAAZ_SYSTEM_PROMPT, f"Transcript:\n{transcript}"
    )
    cultural_data = _call_agent_json(
        settings, CULTURAL_SYSTEM_PROMPT, f"Transcript:\n{transcript}"
    )

    ingredients = [
        ExtractedIngredient(**item) for item in extraction_data.get("ingredients", [])
    ]
    steps = [ExtractedStep(**step) for step in extraction_data.get("steps", [])]

    llm_questions = [
        ClarificationQuestion(**q)
        for q in andaaz_data.get("clarification_questions", [])
    ]
    # Merge any deterministic Hinglish ambiguities missed by the LLM
    seen_phrases = {q.phrase.lower() for q in llm_questions}
    for det_q in detect_hinglish_ambiguities(transcript):
        if det_q.phrase.lower() not in seen_phrases:
            llm_questions.append(det_q)

    cultural_notes = [
        CulturalNote(**n) for n in cultural_data.get("cultural_notes", [])
    ]
    unresolved = list(andaaz_data.get("unresolved_ambiguities", []))
    for q in llm_questions:
        if q.phrase not in unresolved:
            unresolved.append(q.phrase)

    return AnalyzeResponse(
        mode="live_bedrock",
        model_id=settings.bedrock_model_id,
        aws_region=settings.aws_region,
        ingredients=ingredients,
        steps=steps,
        clarification_questions=llm_questions,
        cultural_notes=cultural_notes,
        unresolved_ambiguities=unresolved,
    )


def generate_recipe(
    settings: Settings,
    transcript: str,
    title: str | None,
    storyteller: str | None,
    region: str | None,
    collection: str | None,
    clarifications: list[ClarificationAnswer],
) -> GenerateResponse:
    """Run full human-in-the-loop generation + verification using user clarifications."""
    clarification_block = "\n".join(
        f"- Phrase: {c.phrase}\n  Question: {c.question}\n  User Answer: {c.answer.strip() or 'UNRESOLVED'}"
        for c in clarifications
    ) or "None provided."

    prompt = (
        f"Original Transcript:\n{transcript}\n\n"
        f"User Clarifications (Andaaz Decoder):\n{clarification_block}"
    )

    extraction_data = _call_agent_json(settings, EXTRACTION_SYSTEM_PROMPT, prompt)
    cultural_data = _call_agent_json(settings, CULTURAL_SYSTEM_PROMPT, prompt)

    ingredients = [
        ExtractedIngredient(**item) for item in extraction_data.get("ingredients", [])
    ]
    steps = [ExtractedStep(**step) for step in extraction_data.get("steps", [])]
    cultural_notes = [
        CulturalNote(**n) for n in cultural_data.get("cultural_notes", [])
    ]
    tips = [str(t) for t in cultural_data.get("tips", [])]

    andaaz_items: list[ClarificationQuestion] = []
    unresolved: list[str] = []
    for c in clarifications:
        resolved = bool(c.answer and c.answer.strip())
        if not resolved:
            unresolved.append(c.phrase)
        andaaz_items.append(
            ClarificationQuestion(
                id=c.id,
                phrase=c.phrase,
                question=c.question,
                resolved_answer=c.answer.strip() if resolved else "Unresolved — please confirm with storyteller.",
                is_resolved=resolved,
            )
        )

    # Combine deterministic faithfulness audit with Verification Agent
    det_verification = audit_recipe_faithfulness(transcript, ingredients, clarifications)
    llm_ver_data = _call_agent_json(
        settings,
        VERIFICATION_SYSTEM_PROMPT,
        json.dumps(
            {
                "transcript": transcript,
                "clarifications": [c.model_dump() for c in clarifications],
                "ingredients": [i.model_dump() for i in ingredients],
                "steps": [s.model_dump() for s in steps],
            },
            ensure_ascii=False,
        ),
    )
    llm_verification = VerificationResult(**llm_ver_data)

    # Never upgrade verification status if deterministic audit found issues
    merged_issues = list(llm_verification.issues)
    existing_msgs = {i.message for i in merged_issues}
    for issue in det_verification.issues:
        if issue.message not in existing_msgs:
            merged_issues.append(issue)

    if det_verification.status == "issues_found" or llm_verification.status == "issues_found":
        final_status = "issues_found"
        final_label = "Issues Found — Review Required"
    elif (
        det_verification.status == "needs_clarification"
        or llm_verification.status == "needs_clarification"
        or unresolved
    ):
        final_status = "needs_clarification"
        final_label = "Needs Clarification"
    else:
        final_status = llm_verification.status
        final_label = llm_verification.label

    verification = VerificationResult(
        status=final_status,
        label=final_label,
        summary=llm_verification.summary or det_verification.summary,
        issues=merged_issues,
    )

    return GenerateResponse(
        mode="live_bedrock",
        model_id=settings.bedrock_model_id,
        aws_region=settings.aws_region,
        title=(title or "").strip() or "Preserved Family Recipe",
        subtitle="Generated with AWS Strands Agents & Amazon Bedrock",
        storyteller=(storyteller or "").strip() or "Family Storyteller",
        region=(region or "").strip() or "Family Tradition",
        collection=(collection or "").strip() or "Winter Warmers",
        transcript=transcript,
        ingredients=ingredients,
        steps=steps,
        tips=tips,
        cultural_notes=cultural_notes,
        andaaz_clarifications=andaaz_items,
        unresolved_ambiguities=unresolved,
        verification=verification,
    )
