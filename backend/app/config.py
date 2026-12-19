import os
from dataclasses import dataclass
from typing import Literal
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
    ai_provider: Literal["ollama", "bedrock"] = "ollama"
    ollama_model_id: str = "llama3.2:3b"
    ollama_host: str = "http://localhost:11434"

    @property
    def active_model_id(self):
        return self.ollama_model_id if self.ai_provider == "ollama" else self.bedrock_model_id


def get_settings() -> Settings:
    raw_origins = os.getenv(
        "ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    )
    origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    profile = os.getenv("AWS_PROFILE") or None
    provider = os.getenv("AI_PROVIDER", "ollama").strip().lower()
    if provider not in {"ollama", "bedrock"}:
        raise ValueError("AI_PROVIDER must be either 'ollama' or 'bedrock'.")

    return Settings(
        aws_region=os.getenv("AWS_REGION", "ap-south-1"),
        aws_profile=profile,
        ai_provider=provider,
        ollama_model_id=os.getenv("OLLAMA_MODEL_ID", "llama3.2:3b"),
        ollama_host=os.getenv("OLLAMA_HOST", "http://localhost:11434"),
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
