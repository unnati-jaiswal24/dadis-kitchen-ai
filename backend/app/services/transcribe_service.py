"""Amazon Transcribe async service for Hindi/English/multilingual voice recordings.

Never fabricates transcript text or word-level timestamps.
"""

from __future__ import annotations

import json
import os
import tempfile
import uuid
from pathlib import Path
from typing import Any
from urllib.request import urlopen

from ..config import Settings

SUPPORTED_LANGUAGE_OPTIONS = ["hi-IN", "en-IN", "en-US"]
LOCAL_AUDIO_TYPES = {
    "audio/webm", "audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav",
    "audio/mp4", "audio/m4a", "audio/ogg", "audio/flac", "video/webm",
}


def transcribe_local_audio(data: bytes, filename: str, content_type: str, max_upload_mb: int) -> dict[str, Any]:
    """Transcribe an uploaded recording locally with multilingual faster-whisper."""
    if content_type not in LOCAL_AUDIO_TYPES:
        raise ValueError("Unsupported audio format. Upload WEBM, MP3, WAV, M4A, OGG, or FLAC audio.")
    if not data:
        raise ValueError("Uploaded audio is empty.")
    if len(data) > max_upload_mb * 1024 * 1024:
        raise ValueError(f"Audio exceeds the {max_upload_mb} MB upload limit.")
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        raise RuntimeError("Local transcription is unavailable. Install backend requirements, including faster-whisper.") from exc

    model_name = os.getenv("WHISPER_MODEL", "small")
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    suffix = Path(filename or "recording.webm").suffix[:10] or ".audio"
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp_file:
            temp_file.write(data)
            temp_path = temp_file.name
        segments, info = model.transcribe(temp_path, language=None, task="transcribe", vad_filter=True)
        transcript = " ".join(segment.text.strip() for segment in segments).strip()
        if not transcript:
            raise ValueError("No speech was detected. Try a clearer or longer recording.")
        return {
            "transcript": transcript,
            "language": info.language,
            "language_probability": info.language_probability,
            "provider": "faster-whisper",
            "model_id": model_name,
        }
    finally:
        if temp_path:
            Path(temp_path).unlink(missing_ok=True)


def _get_transcribe_client(settings: Settings):
    import boto3

    session = boto3.Session(
        profile_name=settings.aws_profile,
        region_name=settings.aws_region,
    )
    return session.client("transcribe")


def start_transcription_job(
    settings: Settings,
    s3_uri: str,
    media_format: str = "webm",
    language_code: str | None = None,
    identify_multiple_languages: bool = True,
    transcribe_client=None,
) -> dict[str, Any]:
    if not s3_uri.startswith("s3://"):
        raise ValueError("s3_uri must be a valid s3:// URI.")

    client = transcribe_client or _get_transcribe_client(settings)
    job_name = f"dadis-kitchen-{uuid.uuid4().hex[:16]}"

    params: dict[str, Any] = {
        "TranscriptionJobName": job_name,
        "Media": {"MediaFileUri": s3_uri},
        "MediaFormat": media_format.lower().lstrip("."),
    }

    if language_code:
        params["LanguageCode"] = language_code
    elif identify_multiple_languages:
        params["IdentifyMultipleLanguages"] = True
        params["LanguageOptions"] = SUPPORTED_LANGUAGE_OPTIONS
    else:
        params["IdentifyLanguage"] = True
        params["LanguageOptions"] = SUPPORTED_LANGUAGE_OPTIONS

    response = client.start_transcription_job(**params)
    job = response.get("TranscriptionJob", {})
    return {
        "job_name": job.get("TranscriptionJobName", job_name),
        "status": job.get("TranscriptionJobStatus", "IN_PROGRESS"),
        "s3_uri": s3_uri,
        "language_code": job.get("LanguageCode"),
    }


def extract_word_timestamps(transcript_payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Extract genuine word-level timestamps from Amazon Transcribe JSON output."""
    items = transcript_payload.get("results", {}).get("items", [])
    words: list[dict[str, Any]] = []
    for item in items:
        if item.get("type") != "pronunciation":
            continue
        alts = item.get("alternatives", [])
        if not alts:
            continue
        content = alts[0].get("content", "")
        start_time = item.get("start_time")
        end_time = item.get("end_time")
        if content and start_time is not None and end_time is not None:
            words.append(
                {
                    "word": content,
                    "start_time": float(start_time),
                    "end_time": float(end_time),
                    "confidence": float(alts[0].get("confidence", 0.0)),
                }
            )
    return words


def get_transcription_status(
    settings: Settings,
    job_name: str,
    transcribe_client=None,
    transcript_fetcher=None,
) -> dict[str, Any]:
    client = transcribe_client or _get_transcribe_client(settings)
    response = client.get_transcription_job(TranscriptionJobName=job_name)
    job = response.get("TranscriptionJob", {})
    status = job.get("TranscriptionJobStatus", "UNKNOWN")

    result: dict[str, Any] = {
        "job_name": job.get("TranscriptionJobName", job_name),
        "status": status,
        "language_code": job.get("LanguageCode"),
        "failure_reason": job.get("FailureReason"),
        "transcript": None,
        "word_timestamps": [],
        "media_uri": job.get("Media", {}).get("MediaFileUri"),
    }

    if status == "COMPLETED":
        transcript_uri = job.get("Transcript", {}).get("TranscriptFileUri")
        if transcript_uri:
            if transcript_fetcher:
                payload = transcript_fetcher(transcript_uri)
            else:
                with urlopen(transcript_uri, timeout=15) as resp:  # noqa: S310
                    payload = json.loads(resp.read().decode("utf-8"))

            transcripts = payload.get("results", {}).get("transcripts", [])
            result["transcript"] = transcripts[0].get("transcript", "") if transcripts else ""
            result["word_timestamps"] = extract_word_timestamps(payload)

    return result
