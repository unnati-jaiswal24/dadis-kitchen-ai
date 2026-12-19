# Dadi's Kitchen AI — AWS Winter Hacks submission

## Project title
Dadi's Kitchen AI

## One-line pitch
Preserve a grandmother's recipe, voice, and cultural cooking knowledge in a traceable digital family cookbook.

## Short project description
Dadi's Kitchen AI converts Hindi, Hinglish, and English family recipe narrations into structured, source-grounded recipes. It combines local transcription and Ollama-powered four-agent processing with human clarification and Amazon S3/DynamoDB storage.

## Problem statement
Family recipes are often communicated orally and rely on intuitive measurements and visual cues. Recordings, informal notes, and memories can be lost or misinterpreted. Existing recipe tools may impose fixed quantities or invent information not present in the original narration.

## Proposed solution
Users record or upload a recipe, edit a local Whisper transcript, run extraction and cultural/context agents, answer meaningful clarification questions, and review independent verification before saving to DynamoDB. Original audio is stored privately in S3.

## Technical architecture
React/Vite frontend -> FastAPI -> local Whisper -> Ollama llama3.2:3b native JSON-schema adapter -> Extraction, Andaaz, Cultural, and Verification agents -> deterministic ordering/source-grounding guardrails -> human clarifications -> S3/DynamoDB.

## AWS services used
- Amazon S3 for private original audio storage and presigned authorized playback.
- Amazon DynamoDB for recipe and metadata CRUD.
- AWS Strands Agents SDK architecture for agent/provider integration.
- AWS CLI/IAM credential chain.

Amazon Bedrock is not claimed working; Bedrock inference is restricted in the current account and Ollama is the active provider.

## Innovation
- Source-traceable extraction with transcript offsets.
- Cultural and traditional expressions preserved rather than normalized away.
- Deterministic ordering and validation around probabilistic LLM output.
- Optional human clarification with deduplicated, context-aware questions.

## Social impact
The project helps families preserve oral culinary heritage across generations and languages, including elders' terminology and cooking intuition that conventional recipe databases may erase.

## Challenges faced
- Structured output reliability across small multilingual models.
- Distinguishing explicit, approximate, subjective, technique, and sensory expressions.
- Preventing hallucinated quantities and unrelated source excerpts.
- Coordinating source grounding and chronological ordering deterministically.
- Working within restricted Bedrock authorization.

## AI coding tools used
- GitHub Copilot SDK in VS Code.

## 2-minute 45-second demo script

**0:00–0:15 — Introduction**
"Dadi's Kitchen AI is a family culinary-heritage archive. It preserves what an elder actually says instead of forcing traditional oral recipes into invented modern measurements."

**0:15–0:40 — Landing and atlas**
Show the animated landing page and the culinary atlas/atlas regional experience. Explain that regional context remains metadata or exploration, while the core workflow begins with a family voice.

**0:40–1:05 — Record/transcript**
Open Record a Memory. Record or upload a recipe and explain that the backend uses local Whisper. Show the editable transcript. If local Whisper/AWS is unavailable during the live demo, clearly use the preloaded transcript or a working upload rather than claiming it succeeded.

**1:05–1:35 — AI analysis**
Submit the Gajar Ka Halwa transcript. Show ingredients, original quantities, source excerpts, and ordered steps. Call out `swaad anusar` as unresolved preference, while `aadha kilo`, `ek litre`, and `ek chutki` are preserved.

**1:35–1:55 — Clarification and verification**
Show the deduplicated clarification question and explain that low heat and sensory endpoints are preserved rather than converted to exact temperatures or durations. Show verification warnings only for genuine unresolved preferences, not traditional measurements.

**1:55–2:20 — AWS**
Only if credentials/services have been demonstrated beforehand: upload audio to S3 and show the private object/presigned playback, then create/list a DynamoDB recipe record. If AWS live operations are unavailable, say so explicitly and show code/configuration/status instead of fabricating a live demo.

**2:20–2:45 — Conclusion**
"Dadi's Kitchen AI combines local AI, source traceability, human clarification, and AWS storage. It preserves cultural knowledge for future generations while keeping uncertainty visible. Thank you."

## Immediate Git/GitHub commands

Review and commit locally:

```bash
cd /path/to/Dadi's_Kitchen
git status
git add README.md SUBMISSION.md .gitignore
git add backend/app backend/tests backend/requirements.txt backend/.env.example
git add package.json package-lock.json src public index.html vite.config.js
git commit -m "Prepare Dadi's Kitchen AI hackathon submission"
```

Create/push only after user permission:

```bash
git remote -v
git remote add origin <YOUR_PUBLIC_REPOSITORY_URL>
git push -u origin main
```
