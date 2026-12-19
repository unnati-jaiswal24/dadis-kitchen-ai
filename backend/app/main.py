from __future__ import annotations

import asyncio
import io
from functools import partial
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .agents import analyze_transcript, generate_recipe, is_strands_installed
from .config import get_settings
from .schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    GenerateRequest,
    GenerateResponse,
)
from .services.dynamodb_service import (
    create_recipe_item,
    delete_recipe_item,
    get_recipe_item,
    list_recipe_items,
    update_recipe_item,
)
from .services.s3_service import generate_presigned_get_url, upload_private_media
from .services.transcribe_service import get_transcription_status, start_transcription_job, transcribe_local_audio

settings = get_settings()

app = FastAPI(
    title="Dadi's Kitchen AI API",
    description="FastAPI backend integrating AWS Strands Agents, Bedrock, S3, Transcribe, and DynamoDB.",
    version="0.3.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


class TranscribeStartRequest(BaseModel):
    s3_uri: str
    media_format: str = "webm"
    language_code: str | None = None
    identify_multiple_languages: bool = True


def _check_aws_credentials_present() -> bool:
    """Check if the standard AWS credential chain can resolve credentials locally."""
    try:
        import boto3

        session = boto3.Session(
            profile_name=settings.aws_profile,
            region_name=settings.aws_region,
        )
        return session.get_credentials() is not None
    except Exception:
        return False


@app.get("/api/health")
async def health() -> dict[str, Any]:
    strands_ok = is_strands_installed()
    creds_ok = _check_aws_credentials_present()
    s3_configured = bool(settings.s3_bucket_name) and creds_ok
    dynamodb_configured = bool(settings.dynamodb_table_name) and creds_ok
    transcribe_configured = bool(settings.s3_bucket_name) and creds_ok
    bedrock_configured = strands_ok and creds_ok

    return {
        "status": "ok" if creds_ok else "degraded",
        "service": "dadis-kitchen-ai-backend",
        "aws_region": settings.aws_region,
        "bedrock_model_id": settings.bedrock_model_id,
        "ai_provider": settings.ai_provider,
        "active_model_id": settings.active_model_id,
        "strands_installed": strands_ok,
        "credentials_found": creds_ok,
        "bedrock_configured": bedrock_configured,
        "services": {
            "bedrock": {
                "configured": bedrock_configured,
                "live_tested": False,
                "model_id": settings.bedrock_model_id,
            },
            "s3": {
                "configured": s3_configured,
                "live_tested": False,
                "bucket_set": bool(settings.s3_bucket_name),
            },
            "transcribe": {
                "configured": transcribe_configured,
                "live_tested": False,
            },
            "dynamodb": {
                "configured": dynamodb_configured,
                "live_tested": False,
                "table_set": bool(settings.dynamodb_table_name),
            },
        },
        "message": (
            "Backend running; AWS services require configuration/activation before live calls."
            if not creds_ok
            else "Backend running; service configuration detected (not yet live-tested)."
        ),
    }


@app.post("/api/recipes/analyze", response_model=AnalyzeResponse)
async def analyze_recipe(payload: AnalyzeRequest) -> AnalyzeResponse:
    if not is_strands_installed():
        raise HTTPException(
            status_code=503,
            detail="Recipe creation is temporarily unavailable (strands-agents SDK not installed).",
        )
    try:
        loop = asyncio.get_running_loop()
        return await asyncio.wait_for(
            loop.run_in_executor(
                None, partial(analyze_transcript, settings, payload.transcript)
            ),
            timeout=settings.request_timeout_seconds,
        )
    except asyncio.TimeoutError as exc:
        raise HTTPException(
            status_code=504,
            detail=f"Analysis timed out after {settings.request_timeout_seconds} seconds.",
        ) from exc
    except ValueError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"{settings.ai_provider} analysis failed: {exc}") from exc


@app.post("/api/recipes/generate", response_model=GenerateResponse)
async def generate_recipe_endpoint(payload: GenerateRequest) -> GenerateResponse:
    if not is_strands_installed():
        raise HTTPException(
            status_code=503,
            detail="Recipe creation is temporarily unavailable (strands-agents SDK not installed).",
        )
    try:
        loop = asyncio.get_running_loop()
        return await asyncio.wait_for(
            loop.run_in_executor(
                None,
                partial(
                    generate_recipe,
                    settings,
                    payload.transcript,
                    payload.title,
                    payload.storyteller,
                    payload.region,
                    payload.collection,
                    payload.clarifications,
                ),
            ),
            timeout=settings.request_timeout_seconds,
        )
    except asyncio.TimeoutError as exc:
        raise HTTPException(
            status_code=504,
            detail=f"Generation timed out after {settings.request_timeout_seconds} seconds.",
        ) from exc
    except ValueError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"{settings.ai_provider} generation failed: {exc}") from exc


# --- Amazon S3 Media Endpoints ---

@app.post("/api/media/upload")
async def upload_media(
    file: UploadFile = File(...),
    prefix: str = Form("audio"),
) -> dict[str, Any]:
    try:
        data = await file.read()
        result = upload_private_media(
            settings=settings,
            file_obj=io.BytesIO(data),
            filename=file.filename or "upload",
            content_type=file.content_type or "application/octet-stream",
            size_bytes=len(data),
            prefix=prefix,
        )
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"S3 upload failed: {exc}") from exc


@app.get("/api/media/presign")
async def presign_media(object_key: str = Query(..., min_length=1)) -> dict[str, Any]:
    try:
        url = generate_presigned_get_url(settings, object_key)
        return {
            "object_key": object_key,
            "presigned_url": url,
            "expires_in_seconds": settings.s3_presigned_url_expiry_seconds,
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Failed to generate presigned URL: {exc}") from exc


# --- Amazon Transcribe Endpoints ---

@app.post("/api/transcribe/start")
async def transcribe_start(payload: TranscribeStartRequest) -> dict[str, Any]:
    try:
        return start_transcription_job(
            settings=settings,
            s3_uri=payload.s3_uri,
            media_format=payload.media_format,
            language_code=payload.language_code,
            identify_multiple_languages=payload.identify_multiple_languages,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Failed to start transcription job: {exc}") from exc


@app.post("/api/transcribe/local")
async def transcribe_local(file: UploadFile = File(...)) -> dict[str, Any]:
    try:
        data = await file.read(settings.max_upload_mb * 1024 * 1024 + 1)
        if settings.s3_bucket_name:
            upload_private_media(
                settings, io.BytesIO(data), file.filename or "recording",
                file.content_type or "application/octet-stream", len(data), prefix="audio",
            )
        loop = asyncio.get_running_loop()
        result = await loop.run_in_executor(
            None,
            partial(
                transcribe_local_audio, data, file.filename or "recording",
                file.content_type or "application/octet-stream", settings.max_upload_mb,
            ),
        )
        result["audio_stored_in_s3"] = bool(settings.s3_bucket_name)
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Local transcription failed: {exc}") from exc


@app.get("/api/transcribe/{job_name}")
async def transcribe_poll(job_name: str) -> dict[str, Any]:
    try:
        return get_transcription_status(settings, job_name)
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Failed to poll transcription job: {exc}") from exc


# --- Amazon DynamoDB Recipe CRUD Endpoints ---

@app.get("/api/recipes")
async def list_recipes() -> dict[str, Any]:
    try:
        items = list_recipe_items(settings)
        return {"items": items, "count": len(items)}
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Failed to list recipes: {exc}") from exc


@app.get("/api/recipes/{recipe_id}")
async def get_recipe(recipe_id: str) -> dict[str, Any]:
    try:
        item = get_recipe_item(settings, recipe_id)
        if not item:
            raise HTTPException(status_code=404, detail="Recipe not found.")
        return item
    except HTTPException:
        raise
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Failed to retrieve recipe: {exc}") from exc


@app.post("/api/recipes", status_code=201)
async def create_recipe(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return create_recipe_item(settings, payload)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Failed to create recipe: {exc}") from exc


@app.put("/api/recipes/{recipe_id}")
async def update_recipe(recipe_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    try:
        updated = update_recipe_item(settings, recipe_id, payload)
        if not updated:
            raise HTTPException(status_code=404, detail="Recipe not found.")
        return updated
    except HTTPException:
        raise
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Failed to update recipe: {exc}") from exc


@app.delete("/api/recipes/{recipe_id}")
async def delete_recipe(recipe_id: str) -> dict[str, Any]:
    try:
        deleted = delete_recipe_item(settings, recipe_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Recipe not found.")
        return {"deleted": True, "id": recipe_id}
    except HTTPException:
        raise
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Failed to delete recipe: {exc}") from exc
