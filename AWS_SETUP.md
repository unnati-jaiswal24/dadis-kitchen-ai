# AWS Setup Guide — Dadi's Kitchen AI

No AWS resources are provisioned automatically. Follow these manual steps once your AWS account is active.

## 1. Required AWS Resources

1. **Amazon S3 (Private Bucket)**
   - Create a private bucket (e.g., `dadis-kitchen-media-<account-id>-<region>`).
   - Keep **Block all public access** enabled.
   - Enable default encryption (`SSE-S3` / `AES256`).
   - Do **not** make objects public; the backend serves expiring presigned URLs.

2. **Amazon DynamoDB**
   - Create a table (e.g., `dadis-kitchen-recipes`).
   - Partition key: `id` (`String`).
   - Capacity mode: **On-demand**.

3. **Amazon Bedrock**
   - Enable model access in the target region for your chosen model (default: `anthropic.claude-3-5-sonnet-20241022-v2:0`).

4. **Amazon Transcribe**
   - No pre-created resource required. The backend starts async jobs using the S3 URI of uploaded audio (`hi-IN`, `en-IN`, `en-US`).

## 2. Minimum IAM Permissions

Attach a scoped IAM policy to your development user/role:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "S3PrivateMedia",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject"],
      "Resource": "arn:aws:s3:::YOUR_BUCKET_NAME/*"
    },
    {
      "Sid": "TranscribeJobs",
      "Effect": "Allow",
      "Action": [
        "transcribe:StartTranscriptionJob",
        "transcribe:GetTranscriptionJob"
      ],
      "Resource": "*"
    },
    {
      "Sid": "DynamoDBRecipes",
      "Effect": "Allow",
      "Action": [
        "dynamodb:PutItem",
        "dynamodb:GetItem",
        "dynamodb:Scan",
        "dynamodb:DeleteItem"
      ],
      "Resource": "arn:aws:dynamodb:YOUR_REGION:YOUR_ACCOUNT_ID:table/YOUR_TABLE_NAME"
    },
    {
      "Sid": "BedrockInvoke",
      "Effect": "Allow",
      "Action": ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      "Resource": "arn:aws:bedrock:YOUR_REGION::foundation-model/YOUR_MODEL_ID"
    }
  ]
}
```

## 3. Environment Variables

Copy `backend/.env.example` to `backend/.env` (never commit `.env` to Git):

```env
AWS_REGION=us-east-1
AWS_PROFILE=
BEDROCK_MODEL_ID=anthropic.claude-3-5-sonnet-20241022-v2:0
S3_BUCKET_NAME=YOUR_BUCKET_NAME
S3_PRESIGNED_URL_EXPIRY_SECONDS=900
MAX_UPLOAD_MB=25
DYNAMODB_TABLE_NAME=YOUR_TABLE_NAME
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
REQUEST_TIMEOUT_SECONDS=60
```

Credentials are resolved via the standard AWS credential provider chain (`AWS_PROFILE`, `~/.aws/credentials`, IAM role, or environment variables). Never expose AWS credentials to the React frontend.

## 4. Live Integration Verification Checklist

After activating AWS and starting the backend (`uvicorn app.main:app --reload --port 8000`):

1. `GET /api/health` — confirm `services.bedrock.configured`, `services.s3.configured`, `services.transcribe.configured`, and `services.dynamodb.configured` are `true`.
2. `POST /api/media/upload` — upload a short `.webm`/`.mp3` file; confirm a private `object_key` and expiring `presigned_url` are returned.
3. `POST /api/transcribe/start` → `GET /api/transcribe/{job_name}` — poll until `COMPLETED` and verify genuine `transcript` and `word_timestamps`.
4. `POST /api/recipes/analyze` and `POST /api/recipes/generate` — verify live Bedrock extraction, clarification questions, and review output.
5. `POST /api/recipes` → `GET /api/recipes` → `PUT /api/recipes/{id}` → `DELETE /api/recipes/{id}` — verify DynamoDB persistence end-to-end.
