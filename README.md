# Dadi's Kitchen AI

Preserve family recipes and the voices behind them.

## Problem statement

Traditional family recipes are often transmitted through informal speech, memory,
and intuitive measurements. Recordings and handwritten notes can lose ingredients,
cooking conditions, family context, and provenance. Dadi's Kitchen AI turns Hindi,
Hinglish, and English narrations into reviewable, structured recipe records without
presenting uncertain AI output as fact.

## Solution

Dadi's Kitchen AI provides a warm, accessible recipe-preservation workflow:
record/upload audio, transcribe locally, review extracted ingredients and steps,
answer only meaningful clarification questions, verify source grounding, and save
the result to a family cookbook.

## Key features

- Browser recording and audio upload.
- Local Whisper-based transcription.
- Four-agent FastAPI workflow.
- Human-in-the-loop ambiguity clarification.
- Source excerpts and character offsets for traceability.
- Deterministic ingredient and step ordering.
- Private AWS S3 audio storage and DynamoDB recipe CRUD.
- Preserved React/Vite culinary atlas and frontend experience.

## Architecture

```mermaid
flowchart LR
  U[Browser: record/upload] --> F[React + Vite]
  F --> API[FastAPI]
  API --> W[Local Whisper]
  W --> T[Editable transcript]
  T --> E[Extraction Agent]
  T --> A[Andaaz Agent]
  T --> C[Cultural Agent]
  E --> V[Verification Agent]
  A --> HITL[Human clarifications]
  HITL --> V
  V --> R[Structured recipe]
  R --> DB[DynamoDB]
  API --> S3[Private S3 audio]
```

### Agent workflow

- **Extraction:** ingredients, quantities, preparation details, steps, and excerpts.
- **Andaaz:** context-aware ambiguity and optional human clarification.
- **Cultural:** only meaningful observations grounded in the transcript.
- **Verification:** independent source, quantity, completeness, ordering, and grounding checks.

## Technology stack

- React 19, Vite, Tailwind CSS
- Python, FastAPI, Pydantic
- Ollama `llama3.2:3b`
- AWS Strands Agents SDK (integration architecture)
- faster-whisper
- Amazon S3 and DynamoDB
- Amazon Transcribe adapter

## AWS integration

- **Amazon S3:** private family audio storage and temporary presigned playback.
- **DynamoDB:** recipe and transcript/metadata CRUD.
- **Region:** `ap-south-1`
- Existing resources:
  - S3: `dadis-kitchen-audio-1797657569`
  - DynamoDB: `dadis-kitchen-recipes`

Amazon Bedrock is configured for future use but Ollama is the active inference
provider. Bedrock inference is not demonstrated or claimed working because account
authorization is currently restricted.

Use the AWS CLI standard credential chain or an IAM role. Do not commit `.env`,
credentials, or keys.

## Local installation

Prerequisites: Python 3.11+, Node.js, Ollama, and ffmpeg.

```bash
ollama pull llama3.2:3b

cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

In another terminal:

```bash
npm ci
npm run dev
```

Production frontend build:

```bash
npm run build
```

API documentation: `http://localhost:8000/docs`

## Tests

Backend:

```bash
cd backend
source .venv/bin/activate
python -m pytest -q
```

Actual latest repository test run: **29 passed**.

Frontend:

```bash
npm run build
```

Latest build: **passed** (Vite production build).

The repository unit suite and live Ollama checks must be distinguished. AWS live
operations should only be described as tested when an actual AWS call and response
have been observed; this README does not claim unobserved live AWS results.

## Guardrails

- Traditional and approximate measurements are preserved rather than converted.
- Subjective quantities remain unresolved preferences unless clarified.
- Source excerpts and offsets are validated against the transcript.
- Ingredients and steps are deterministically ordered.
- Clarification questions are deduplicated and contextual.
- Hallucinated or unsupported recipe facts remain verification findings.

## Known limitations

- Bedrock inference is blocked by current account authorization.
- Whisper model download/runtime requirements may affect first transcription.
- Live AWS connectivity depends on valid local credentials or a deployment IAM role.
- Semantic model accuracy may vary and should be evaluated before high-risk use.
- Live multi-case LLM metrics are not claimed unless measured in an actual run.

## AI coding tools

- GitHub Copilot SDK in VS Code

## Future improvements

- Broaden multilingual gold-standard evaluation.
- Add live AWS integration evidence.
- Add authenticated family cookbook sharing.
- Enable Bedrock when account authorization becomes available.
- Add offline/low-resource transcription deployment options.
