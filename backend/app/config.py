import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    aws_region: str
    aws_profile: str | None
    bedrock_model_id: str
    s3_bucket_name: str
    s3_presigned_url_expiry_seconds: int
    dynamodb_table_name: str
    max_upload_mb: int
    allowed_origins: list[str]
    request_timeout_seconds: int


def get_settings() -> Settings:
    raw_origins = os.getenv(
        "ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    )
    origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    profile = os.getenv("AWS_PROFILE") or None

    return Settings(
        aws_region=os.getenv("AWS_REGION", "us-east-1"),
        aws_profile=profile,
        bedrock_model_id=os.getenv(
            "BEDROCK_MODEL_ID", "anthropic.claude-3-5-sonnet-20241022-v2:0"
        ),
        s3_bucket_name=os.getenv("S3_BUCKET_NAME", "").strip(),
        s3_presigned_url_expiry_seconds=int(
            os.getenv("S3_PRESIGNED_URL_EXPIRY_SECONDS", "900")
        ),
        dynamodb_table_name=os.getenv("DYNAMODB_TABLE_NAME", "").strip(),
        max_upload_mb=int(os.getenv("MAX_UPLOAD_MB", "25")),
        allowed_origins=origins,
        request_timeout_seconds=int(os.getenv("REQUEST_TIMEOUT_SECONDS", "60")),
    )
