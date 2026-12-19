"""Amazon S3 service for private audio recordings & optional storyteller photographs."""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import BinaryIO

from ..config import Settings

ALLOWED_AUDIO_TYPES = {
    "audio/webm",
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/mp4",
    "audio/m4a",
    "audio/ogg",
    "audio/flac",
}

ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
}

ALLOWED_CONTENT_TYPES = ALLOWED_AUDIO_TYPES | ALLOWED_IMAGE_TYPES


def validate_upload(content_type: str, size_bytes: int, max_upload_mb: int) -> None:
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise ValueError(
            f"Unsupported file type '{content_type}'. Allowed types: audio (webm, mp3, wav, m4a, ogg, flac) and image (jpeg, png, webp)."
        )
    max_bytes = max_upload_mb * 1024 * 1024
    if size_bytes <= 0:
        raise ValueError("Uploaded file is empty.")
    if size_bytes > max_bytes:
        raise ValueError(
            f"File exceeds maximum allowed size of {max_upload_mb} MB."
        )


def _get_s3_client(settings: Settings):
    import boto3

    session = boto3.Session(
        profile_name=settings.aws_profile,
        region_name=settings.aws_region,
    )
    return session.client("s3")


def upload_private_media(
    settings: Settings,
    file_obj: BinaryIO,
    filename: str,
    content_type: str,
    size_bytes: int,
    prefix: str = "audio",
    s3_client=None,
) -> dict:
    if not settings.s3_bucket_name:
        raise RuntimeError("S3_BUCKET_NAME is not configured.")

    validate_upload(content_type, size_bytes, settings.max_upload_mb)

    ext = Path(filename or "upload").suffix.lower()[:10]
    safe_prefix = "photos" if prefix == "photos" or content_type in ALLOWED_IMAGE_TYPES else "audio"
    object_key = f"{safe_prefix}/{uuid.uuid4().hex}{ext}"

    client = s3_client or _get_s3_client(settings)
    client.upload_fileobj(
        file_obj,
        settings.s3_bucket_name,
        object_key,
        ExtraArgs={
            "ContentType": content_type,
            "ServerSideEncryption": "AES256",
        },
    )

    presigned_url = generate_presigned_get_url(settings, object_key, s3_client=client)
    return {
        "bucket": settings.s3_bucket_name,
        "object_key": object_key,
        "content_type": content_type,
        "size_bytes": size_bytes,
        "s3_uri": f"s3://{settings.s3_bucket_name}/{object_key}",
        "presigned_url": presigned_url,
        "expires_in_seconds": settings.s3_presigned_url_expiry_seconds,
    }


def generate_presigned_get_url(
    settings: Settings,
    object_key: str,
    expires_in: int | None = None,
    s3_client=None,
) -> str:
    if not settings.s3_bucket_name:
        raise RuntimeError("S3_BUCKET_NAME is not configured.")
    if not object_key or ".." in object_key:
        raise ValueError("Invalid object key.")

    client = s3_client or _get_s3_client(settings)
    expiry = expires_in or settings.s3_presigned_url_expiry_seconds
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.s3_bucket_name, "Key": object_key},
        ExpiresIn=expiry,
    )
