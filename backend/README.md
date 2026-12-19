# Dadi's Kitchen AI — Backend (Phase 2)

FastAPI backend implementing the 4-agent **AWS Strands Agents SDK + Amazon Bedrock** workflow:

1. **Recipe Extraction Agent** — extracts ingredients, measurements, preparation steps, and source excerpts from Hindi, Hinglish, or English transcripts.
2. **Andaaz Decoder Agent** — flags ambiguous phrases (e.g., `"thoda sa"`, `"andaaze se"`, `"jab tak achhe se bhun jaaye"`) and generates contextual clarification questions.
3. **Cultural Context Agent** — extracts only techniques, memories, and sensory cues explicitly supported by the source transcript.
4. **Verification Agent** — checks faithfulness against the transcript and user clarifications and detects unsupported measurements.

## Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `.env` to set `AWS_REGION`, `BEDROCK_MODEL_ID`, and `ALLOWED_ORIGINS`.

AWS credentials are loaded via the **standard AWS credential provider chain** (`AWS_PROFILE`, `~/.aws/credentials`, IAM role, or environment variables). Never hardcode credentials in `.env` or source code.

## Run locally

```bash
uvicorn app.main:app --reload --port 8000
```

Endpoints:
- `GET /api/health`
- `POST /api/recipes/analyze`
- `POST /api/recipes/generate`

## Run tests

```bash
pytest
```
