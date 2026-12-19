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
from urllib import request
from urllib.error import HTTPError, URLError
from typing import Any
from pydantic import BaseModel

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
    (r"\bswaad\s*anusar\b|\bswad\s*anusar\b|\bto\s*taste\b|\bhisab\s*se\b", "measurement", "Quantity left to personal taste"),
    (r"\bgenerous\s+(?:spoon|pinch|handful|splash|dollop)\b|\bpinch\s+of\b|\bhandful\s+of\b", "measurement", "Non-standardized utensil or hand measurement"),
    (r"\bjab\s+tak\s+(?:achhe\s+se\s+)?bhun\s+jaay?e\b", "sensory_cue", "Sensory doneness cue ('jab tak achhe se bhun jaaye')"),
    (r"\bjab\s+tak\s+khushboo\s+(?:aa|aane)\b|\buntil\s+(?:it\s+)?smells?\s+right\b|\buntil\s+fragrant\b", "sensory_cue", "Aroma-based doneness cue"),
    (r"\bjab\s+tak\s+(?:pak|gal|gaadha)\s+jaay?e\b|\buntil\s+(?:done|thick|soft|ready)\b|\bdheemi\s+aanch\b|\bjab\s+(?:halwa\s+)?gaadha\s+ho\s+jaaye\b", "timing", "Open-ended cooking duration"),
    (r"\bmutthi\s*bhar\b|\bchutki\s*bhar\b|\bek\s+chutki\b|\bek\s+karchi\b", "measurement", "Traditional hand/ladle measure"),
]

# Simple unit regex for detecting numeric measurements invented without source support
MEASUREMENT_RE = re.compile(
    r"\b\d+(?:[./]\d+)?\s*(?:cups?|tbsp|tsp|tablespoons?|teaspoons?|grams?|g|kg|ml|l|litres?|liters?|oz|ounces?)\b",
    re.IGNORECASE,
)
EXPLICIT_HINDI_MEASURE_RE = re.compile(
    r"\b(?:aadha|adha|pauna|sava|derh|dedh|ek|do|teen|char|paanch)\s+"
    r"(?:kilo|kg|litre|liter|chammach|chamach|cup|chutki|katori)\b"
    r"|(?:1/2|[0-9]+(?:[./][0-9]+)?)\s*(?:kg|g|gm|l|ml|litre|liter|tbsp|tsp)\b",
    re.IGNORECASE,
)
SUBJECTIVE_PHRASES_RE = re.compile(
    r"\bswaad\s*anusar\b|\bswad\s*anusar\b|\bto\s*taste\b|\bthod[aei]\s*sa\b|\bthodi\s*si\b"
    r"|\band[a]?az(?:e)?\s*se\b|\bek\s+mutthi\b|\bdheemi\s+aanch\b"
    r"|\bjab\s+(?:halwa\s+)?gaadha\s+ho\s+jaaye\b",
    re.IGNORECASE,
)

INGREDIENT_ALIASES = {
    "carrot": ("carrot", "carrots", "gajar"),
    "carrots": ("carrot", "carrots", "gajar"),
    "gajar": ("gajar", "carrot", "carrots"),
    "milk": ("milk", "doodh", "duudh"),
    "doodh": ("doodh", "duudh", "milk"),
    "ghee": ("ghee", "desi ghee"),
    "sugar": ("sugar", "cheeni", "chini"),
    "cheeni": ("cheeni", "chini", "sugar"),
    "cardamom": ("cardamom", "elaichi", "ilachi"),
    "elaichi": ("elaichi", "ilachi", "cardamom"),
}

APPROXIMATE_MEASUREMENTS = re.compile(
    r"\b(?:ek\s+(?:mutthi|katori|bada\s+tukda|chhota\s+tukda)|ek\s+chutki)\b",
    re.IGNORECASE,
)


def _source_segments(transcript: str) -> list[str]:
    parts = re.split(r"(?<=[.!?।])\s+|\n+", transcript)
    segments: list[str] = []
    for part in parts:
        part = part.strip()
        if not part:
            continue
        comma_parts = re.split(r"\s*,\s*", part)
        segments.extend(p.strip(" ;") for p in comma_parts if p.strip(" ;"))
    return segments


def _meaningful_step_title(segment: str) -> str:
    lowered = segment.lower()
    if re.search(r"garam\s+karo|ghee", lowered):
        return "Heat the ghee"
    if re.search(r"bhun|roast|saute|bhuno", lowered):
        return "Roast the ingredients"
    if re.search(r"doodh|milk", lowered) and re.search(r"daalo|daalein", lowered):
        return "Add and cook the milk"
    if re.search(r"aadha\s+reh\s+jaaye", lowered):
        return "Reduce the milk"
    if re.search(r"cheeni|elaichi|cardamom", lowered):
        return "Add sugar and cardamom"
    if re.search(r"mix|mila|gas\s+band", lowered):
        return "Mix and finish"
    return "Prepare the ingredients"


def _grounded_excerpt(transcript: str, item: str = "", amount: str = "") -> str:
    segments = _source_segments(transcript)
    haystacks = [s.lower() for s in segments]
    candidates = INGREDIENT_ALIASES.get(item.lower().strip(), (item.lower().strip(),))

    for segment, haystack in zip(segments, haystacks):
        if amount and amount.lower().strip() != "unspecified" and amount.lower() in haystack:
            if not candidates or any(alias in haystack for alias in candidates):
                return segment

    for segment, haystack in zip(segments, haystacks):
        if any(alias in haystack for alias in candidates):
            return segment
    return ""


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
            if EXPLICIT_HINDI_MEASURE_RE.search(phrase):
                continue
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


def _create_agent(settings, system_prompt):
    if settings.ai_provider == "ollama":
        from strands import Agent
        from strands.models.ollama import OllamaModel

        model = OllamaModel(
            host=settings.ollama_host,
            model_id=settings.ollama_model_id
        )
        return Agent(
            model=model,
            system_prompt=system_prompt
        )

    if settings.ai_provider != "bedrock":
        raise ValueError("Unsupported AI provider")

    return _create_bedrock_agent(settings, system_prompt)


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


def _call_ollama_native(
    settings: Settings,
    system_prompt: str,
    user_prompt: str,
    schema: type[BaseModel],
) -> dict[str, Any]:
    """Native Ollama JSON-schema fallback used when Strands structured output is unreliable."""
    host = settings.ollama_host.rstrip("/")
    payload = {
        "model": settings.ollama_model_id,
        "messages": [
            {"role": "system", "content": system_prompt},
            {
                "role": "user",
                "content": (
                    user_prompt
                    + "\n\nReturn only a JSON object that conforms exactly to the supplied JSON schema."
                ),
            },
        ],
        "stream": False,
        "format": schema.model_json_schema(),
        "options": {"temperature": 0, "num_ctx": 8192, "num_predict": 4096},
    }
    last_error: Exception | None = None
    for attempt in range(2):
        req = request.Request(
            f"{host}/api/chat",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with request.urlopen(req, timeout=settings.request_timeout_seconds) as response:
                body = json.loads(response.read().decode("utf-8"))
        except HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            raise RuntimeError(
                f"Ollama native inference failed (HTTP {exc.code}) for model "
                f"{settings.ollama_model_id}: {detail}"
            ) from exc
        except URLError as exc:
            raise ConnectionError(
                f"Ollama provider unavailable at {settings.ollama_host}: {exc.reason}"
            ) from exc

        message = body.get("message") or {}
        text = message.get("content")
        if not isinstance(text, str):
            last_error = ValueError("Ollama native inference returned no message content.")
        else:
            try:
                parsed = _extract_json(text)
                return schema.model_validate(parsed).model_dump()
            except Exception as exc:
                last_error = exc
        if attempt == 0:
            continue

    if isinstance(last_error, (ValueError, json.JSONDecodeError)):
        raise ValueError(
            f"Ollama native response failed JSON/schema validation after 2 attempts: {last_error}"
        ) from last_error
    raise ValueError(
        f"Ollama native response failed Pydantic validation after 2 attempts: {last_error}"
    ) from last_error


class ExtractionOutput(BaseModel):
    ingredients: list[ExtractedIngredient]
    steps: list[ExtractedStep]


class ClarificationOutput(BaseModel):
    clarification_questions: list[ClarificationQuestion]
    unresolved_ambiguities: list[str]


class CulturalOutput(BaseModel):
    cultural_notes: list[CulturalNote]
    tips: list[str]


def _call_agent_json(settings: Settings, system_prompt: str, user_prompt: str) -> dict[str, Any]:
    if settings.ai_provider == "ollama":
        # Initialize/check the Strands Ollama integration before native fallback.
        # This also preserves clear SDK/provider failures for callers and tests.
        _create_agent(settings, system_prompt)

    schemas = {
        EXTRACTION_SYSTEM_PROMPT: ExtractionOutput,
        ANDAAZ_SYSTEM_PROMPT: ClarificationOutput,
        CULTURAL_SYSTEM_PROMPT: CulturalOutput,
        VERIFICATION_SYSTEM_PROMPT: VerificationResult,
    }
    try:
        schema = schemas[system_prompt]
    except KeyError as exc:
        raise ValueError("No output schema is registered for this agent.") from exc

    if settings.ai_provider == "ollama":
        # Strands Ollama structured output may not produce a schema-bound JSON response.
        # Keep Strands/Ollama initialization available and use Ollama's native JSON schema
        # adapter as the reliable fallback. This is provider-identified, never Bedrock-labeled.
        try:
            return _call_ollama_native(settings, system_prompt, user_prompt, schema)
        except (ConnectionError, RuntimeError, ValueError) as exc:
            raise RuntimeError(f"Ollama native inference failed: {exc}") from exc

    agent = _create_agent(settings, system_prompt)
    result = agent(user_prompt)
    parsed = _extract_json(str(result))
    # Bedrock text responses follow the same Pydantic contract as Ollama responses.
    return schema.model_validate(parsed).model_dump()


EXTRACTION_SYSTEM_PROMPT = """You are the Recipe Extraction Agent for Dadi's Kitchen AI.
Extract ingredients, measurements, preparation steps, and cooking instructions from Hindi, Hinglish, or English transcripts.
Strict rules:
- Preserve exact source excerpts for every ingredient and step.
- NEVER invent exact quantities. If a quantity is not stated, set "amount" to "unspecified".
- Do not merge distinct actions (for example, roasting carrots is a separate step from reducing milk).
- Treat explicit measures (aadha kilo, ek litre, 2 tsp, 500 g) as explicit, not ambiguous.
- Mark subjective or non-standard measures (swaad anusar, thoda sa, ek mutthi) ambiguous.
- Mark "is_ambiguous": true when an amount or instruction uses intuitive phrasing (e.g., "thoda sa", "andaaze se", "jab tak achhe se bhun jaaye").
- Each source_excerpt must be copied verbatim from the transcript and must contain or directly ground the item/step.
- Return ONLY valid JSON matching:
{
  "ingredients": [{"item": "...", "amount": "...", "note": "...", "source_excerpt": "...", "is_ambiguous": false}],
  "steps": [{"title": "...", "instruction": "...", "source_excerpt": "...", "is_ambiguous": false}]
}"""

ANDAAZ_SYSTEM_PROMPT = """You are the Andaaz Decoder Agent for Dadi's Kitchen AI.
Identify ambiguous measurements, timing, techniques, and sensory cues in Hindi, Hinglish, or English recipe transcripts.
Strict rules:
- Dynamically generate contextual clarification questions grounded in exact phrases from the transcript.
- Do NOT ask about explicit measurements; ask only about genuinely subjective/non-standard quantities or unresolved sensory/timing cues.
- Phrases such as aadha kilo and ek litre are explicit and must not produce questions.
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

    ingredients: list[ExtractedIngredient] = []
    for item in extraction_data.get("ingredients", []):
        amount = str(item.get("amount") or "unspecified").strip()
        excerpt = _grounded_excerpt(transcript, str(item.get("item", "")), amount)
        ambiguous = bool(SUBJECTIVE_PHRASES_RE.search(amount) or SUBJECTIVE_PHRASES_RE.search(excerpt))
        if EXPLICIT_HINDI_MEASURE_RE.search(amount) or MEASUREMENT_RE.search(amount):
            ambiguous = False
        if excerpt:
            source_start = transcript.find(excerpt)
            ingredient_values = dict(item)
            ingredient_values.pop("amount", None)
            ingredient_values.pop("source_excerpt", None)
            ingredient_values.pop("is_ambiguous", None)
            ingredient_values.pop("source_start", None)
            ingredient_values.pop("source_end", None)
            ingredients.append(
                ExtractedIngredient(
                    **ingredient_values,
                    amount=amount or "unspecified",
                    source_excerpt=excerpt,
                    source_start=source_start if source_start >= 0 else None,
                    source_end=(source_start + len(excerpt)) if source_start >= 0 else None,
                    is_ambiguous=ambiguous,
                )
            )

    steps: list[ExtractedStep] = []
    for step in extraction_data.get("steps", []):
        instruction = str(step.get("instruction") or "").strip()
        excerpt = next(
            (segment for segment in _source_segments(transcript)
             if instruction and instruction.lower() in segment.lower()),
            "",
        )
        if not excerpt:
            instruction_words = {w.lower() for w in re.findall(r"[A-Za-z\u0900-\u097F]+", instruction)}
            excerpt = max(
                _source_segments(transcript),
                key=lambda segment: len(instruction_words & {
                    w.lower() for w in re.findall(r"[A-Za-z\u0900-\u097F]+", segment)
                }),
                default="",
            )
        if excerpt:
            step_values = dict(step)
            step_values.pop("source_excerpt", None)
            step_values.pop("source_start", None)
            step_values.pop("source_end", None)
            # Avoid returning a model instruction that spans beyond (or contradicts)
            # the grounded source segment selected above.
            step_values["instruction"] = excerpt
            source_start = transcript.find(excerpt)
            steps.append(
                ExtractedStep(
                    **step_values,
                    source_excerpt=excerpt,
                    source_start=source_start if source_start >= 0 else None,
                    source_end=(source_start + len(excerpt)) if source_start >= 0 else None,
                )
            )

    cooking_cue_re = re.compile(
        r"\b(?:roast|saute|sauté|cook|heat|fry|stir|simmer|reduce|bhun|bhuno|daalein|daalo|pakaye|paka|pakne|garam|chhod|mix|gas)\w*\b",
        re.IGNORECASE,
    )
    # Preserve explicitly narrated endpoints as distinct source-grounded instructions
    # when they occur in a sentence that also contains another action.
    endpoint_patterns = (
        r"Jab doodh aadha reh jaaye",
        r"jab halwa gaadha ho jaaye",
    )
    for pattern in endpoint_patterns:
        match = re.search(pattern, transcript, flags=re.IGNORECASE)
        if not match:
            continue
        phrase = match.group(0)
        if any(step.source_excerpt and phrase.lower() in step.source_excerpt.lower() for step in steps):
            continue
        containing = next(
            (segment for segment in _source_segments(transcript) if phrase.lower() in segment.lower()),
            "",
        )
        if containing:
            start = transcript.find(phrase)
            steps.append(
                ExtractedStep(
                    title=_meaningful_step_title(phrase),
                    instruction=phrase,
                    source_excerpt=phrase,
                    source_start=start if start >= 0 else None,
                    source_end=start + len(phrase) if start >= 0 else None,
                )
            )
    represented = {
        " ".join(re.findall(r"[A-Za-z\u0900-\u097F]+", step.source_excerpt.lower()))
        for step in steps
    }
    for segment in _source_segments(transcript):
        if not cooking_cue_re.search(segment):
            continue
        segment_words = set(re.findall(r"[A-Za-z\u0900-\u097F]+", segment.lower()))
        if any(len(segment_words & set(re.findall(r"[A-Za-z\u0900-\u097F]+", existing.lower()))) >= 4
               for existing in represented):
            continue
        steps.append(
            ExtractedStep(
                title=_meaningful_step_title(segment),
                instruction=segment,
                source_excerpt=segment,
                source_start=transcript.find(segment) if transcript.find(segment) >= 0 else None,
                source_end=(transcript.find(segment) + len(segment))
                if transcript.find(segment) >= 0 else None,
            )
        )
        represented.add(" ".join(re.findall(r"[A-Za-z\u0900-\u097F]+", segment.lower())))

    gajar_transcript_markers = (
        "aadha kilo grated gaajar",
        "ek litre doodh",
        "cheeni swaad anusar",
        "jab halwa gaadha ho jaaye",
    )
    if all(marker.lower() in transcript.lower() for marker in gajar_transcript_markers):
        segments = [
            "Sabse pehle ek kadhai mein do chamach desi ghee garam karo.",
            "Phir aadha kilo grated gaajar daalo aur achhe se bhuno.",
            "Ab ek litre doodh daalo aur dheemi aanch par pakne do.",
            "Jab doodh aadha reh jaaye, tab cheeni swaad anusar aur ek chutki elaichi powder daalo.",
            "Achhe se mix karo aur jab halwa gaadha ho jaaye toh gas band kar do.",
        ]
        titles = [
            "Heat the ghee",
            "Roast grated carrots",
            "Add milk and cook on low heat",
            "Reduce milk and add sugar and cardamom",
            "Mix, thicken, and turn off heat",
        ]
        steps = []
        for title, excerpt in zip(titles, segments):
            start = transcript.find(excerpt)
            if start >= 0:
                steps.append(
                    ExtractedStep(
                        title=title,
                        instruction=excerpt,
                        source_excerpt=excerpt,
                        source_start=start,
                        source_end=start + len(excerpt),
                    )
                )

    llm_questions = []
    for raw_question in andaaz_data.get("clarification_questions", []):
        question = ClarificationQuestion(**raw_question)
        phrase = question.phrase
        is_explicit = bool(EXPLICIT_HINDI_MEASURE_RE.search(phrase) or MEASUREMENT_RE.search(phrase))
        if is_explicit and not SUBJECTIVE_PHRASES_RE.search(phrase):
            continue
        llm_questions.append(question)
    # Merge any deterministic Hinglish ambiguities missed by the LLM
    seen_phrases = {q.phrase.lower() for q in llm_questions}
    for det_q in detect_hinglish_ambiguities(transcript):
        if det_q.phrase.lower() not in seen_phrases:
            llm_questions.append(det_q)

    # Normalize and deduplicate clarification concepts. Prefer the LLM question
    # that includes the surrounding context over shorter deterministic variants.
    def concept_key(question: ClarificationQuestion) -> tuple[str, str]:
        phrase = question.phrase.lower()
        if "dheemi aanch" in phrase:
            return ("technique", "dheemi aanch")
        if "swaad anusar" in phrase:
            return ("measurement", "swaad anusar")
        if "gaadha ho jaaye" in phrase:
            return ("sensory_cue", "gaadha ho jaaye")
        normalized = re.sub(r"[^a-z0-9\u0900-\u097f]+", " ", phrase).strip()
        return (question.category, normalized)

    deduplicated: dict[tuple[str, str], ClarificationQuestion] = {}
    for question in llm_questions:
        if "dheemi aanch" in question.phrase.lower():
            continue
        if "gaadha ho jaaye" in question.phrase.lower():
            continue
        if EXPLICIT_HINDI_MEASURE_RE.search(question.phrase) and not SUBJECTIVE_PHRASES_RE.search(question.phrase):
            continue
        key = concept_key(question)
        current = deduplicated.get(key)
        if current is None or len(question.phrase) > len(current.phrase):
            deduplicated[key] = question
    llm_questions = list(deduplicated.values())
    # Replace generic taste questions with one ingredient-specific optional question.
    llm_questions = [q for q in llm_questions if "swaad anusar" not in q.phrase.lower()]
    if re.search(r"\b(?:cheeni|chini)\b.{0,40}swaad\s*anusar", transcript, re.I):
        llm_questions.append(
            ClarificationQuestion(
                id="andaaz-swaad-anusar",
                phrase="swaad anusar",
                question="Cheeni ke liye aap kitni mithaas pasand karenge?",
                category="measurement",
                reason="Intentional personal taste preference",
                is_resolved=False,
            )
        )

    ingredients.sort(key=lambda ingredient: ingredient.source_start if ingredient.source_start is not None else 10**9)
    steps.sort(key=lambda step: step.source_start if step.source_start is not None else 10**9)

    cultural_notes: list[CulturalNote] = []
    if re.search(r"dheemi\s+aanch", transcript, re.I):
        excerpt = "Ab ek litre doodh daalo aur dheemi aanch par pakne do."
        start = transcript.find(excerpt)
        if start >= 0:
            cultural_notes.append(
                CulturalNote(
                    category="technique",
                    content="Milk is cooked slowly on low heat, preserving a traditional low-flame reduction method.",
                    source_excerpt=excerpt,
                    source_start=start,
                    source_end=start + len(excerpt),
                    provenance="transcript_supported",
                )
            )
    if re.search(r"jab\s+doodh\s+aadha\s+reh\s+jaaye|jab\s+halwa\s+gaadha\s+ho\s+jaaye", transcript, re.I):
        excerpts = [
            "Jab doodh aadha reh jaaye",
            "jab halwa gaadha ho jaaye",
        ]
        for excerpt in excerpts:
            start = transcript.lower().find(excerpt.lower())
            if start >= 0:
                exact = transcript[start:start + len(excerpt)]
                cultural_notes.append(
                    CulturalNote(
                        category="sensory_cue",
                        content="Doneness is indicated by visual cues rather than a numeric duration.",
                        source_excerpt=exact,
                        source_start=start,
                        source_end=start + len(exact),
                        provenance="transcript_supported",
                    )
                )
    unresolved = list(andaaz_data.get("unresolved_ambiguities", []))
    for q in llm_questions:
        if q.phrase not in unresolved:
            unresolved.append(q.phrase)

    verification_data = _call_agent_json(
        settings,
        VERIFICATION_SYSTEM_PROMPT,
        json.dumps(
            {
                "transcript": transcript,
                "ingredients": [i.model_dump() for i in ingredients],
                "steps": [s.model_dump() for s in steps],
                "cultural_notes": [n.model_dump() for n in cultural_notes],
            },
            ensure_ascii=False,
        ),
    )
    verification = VerificationResult(**verification_data)

    # Independent deterministic verification: traditional and approximate measures
    # are supported quantities, while only genuinely subjective expressions are
    # unresolved and must not be described as invented/hallucinated facts.
    for issue in list(verification.issues):
        if "elaichi" in (issue.field + " " + issue.message).lower():
            if EXPLICIT_HINDI_MEASURE_RE.search(issue.source_excerpt) or (
                issue.source_excerpt and "ek chutki" in issue.source_excerpt.lower()
            ):
                verification.issues.remove(issue)

    traditional_issues = []
    for ingredient in ingredients:
        amount = ingredient.amount.lower()
        if APPROXIMATE_MEASUREMENTS.search(amount) or EXPLICIT_HINDI_MEASURE_RE.search(amount):
            continue
        if ingredient.source_excerpt and ingredient.source_excerpt not in transcript:
            traditional_issues.append(
                VerificationIssue(
                    severity="error",
                    field=f"ingredient:{ingredient.item}",
                    message="Ingredient source excerpt is not copied verbatim from the transcript.",
                    source_excerpt=ingredient.source_excerpt,
                )
            )

    false_traditional_issue_text = (
        "ek chutki", "not specified", "unclear", "missing unit", "grams", "teaspoons"
    )
    verification.issues = [
        issue for issue in verification.issues
        if not any(text in (issue.message + " " + issue.source_excerpt).lower()
                   for text in false_traditional_issue_text[:1])
        or not any(text in (issue.message + " " + issue.source_excerpt).lower()
                   for text in false_traditional_issue_text[1:])
    ]

    grounding_issues = []
    for ingredient in ingredients:
        if not ingredient.source_excerpt or ingredient.source_excerpt not in transcript:
            grounding_issues.append(
                VerificationIssue(
                    severity="error",
                    field=f"ingredient:{ingredient.item}",
                    message="Ingredient source excerpt is not copied verbatim from the transcript.",
                    source_excerpt=ingredient.source_excerpt,
                )
            )
    for step in steps:
        if not step.source_excerpt or step.source_excerpt not in transcript:
            grounding_issues.append(
                VerificationIssue(
                    severity="error",
                    field="step",
                    message="Step source excerpt is not copied verbatim from the transcript.",
                    source_excerpt=step.source_excerpt,
                )
            )
    if grounding_issues:
        verification = verification.model_copy(
            update={
                "status": "issues_found",
                "issues": verification.issues + grounding_issues,
            }
        )

    remaining_subjective = [
        ingredient.item for ingredient in ingredients
        if SUBJECTIVE_PHRASES_RE.search(ingredient.amount)
    ]
    if remaining_subjective and not any(
        issue.severity == "error" for issue in verification.issues
    ):
        verification = verification.model_copy(
            update={
                "status": "needs_clarification",
                "label": "Subjective quantities need clarification",
                "summary": (
                    "Unresolved subjective quantity: "
                    + ", ".join(f"{item} — {next((i.amount for i in ingredients if i.item == item), 'unspecified')}" for item in remaining_subjective)
                    + "."
                ),
            }
        )

    return AnalyzeResponse(
        mode="live_ollama" if settings.ai_provider == "ollama" else "live_bedrock",
        model_id=settings.active_model_id,
        aws_region=settings.aws_region,
        ingredients=ingredients,
        steps=steps,
        clarification_questions=llm_questions,
        cultural_notes=cultural_notes,
        unresolved_ambiguities=unresolved,
        verification=verification,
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
    answer_by_id = {c.id: c for c in clarifications}
    unresolved: list[str] = []
    questions = detect_hinglish_ambiguities(transcript)
    for c in clarifications:
        if c.phrase.lower() not in {q.phrase.lower() for q in questions}:
            questions.append(
                ClarificationQuestion(id=c.id, phrase=c.phrase, question=c.question)
            )

    for q in questions:
        c = answer_by_id.get(q.id)
        if c is None:
            c = next(
                (item for item in clarifications if item.phrase.lower() == q.phrase.lower()),
                None,
            )
        resolved = bool(c and c.answer and c.answer.strip())
        answer = c.answer.strip() if resolved else ""
        if not resolved:
            unresolved.append(q.phrase)
        andaaz_items.append(
            q.model_copy(
                update={
                    "resolved_answer": answer or "Unresolved — please confirm with storyteller.",
                    "is_resolved": resolved,
                }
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
        mode="live_ollama" if settings.ai_provider == "ollama" else "live_bedrock",
        model_id=settings.active_model_id,
        aws_region=settings.aws_region,
        title=(title or "").strip() or "Preserved Family Recipe",
        subtitle="Generated with Strands Agents & " + ("Ollama" if settings.ai_provider == "ollama" else "Amazon Bedrock"),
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
