"""Offline unit tests for S3, Transcribe, and DynamoDB services using mocked clients."""

import io
import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock

# Allow running tests even when optional python-dotenv is not installed in the base interpreter
sys.modules.setdefault("dotenv", MagicMock(load_dotenv=lambda *a, **kw: None))

from app.config import Settings  # noqa: E402
from app.services.dynamodb_service import (  # noqa: E402
    create_recipe_item,
    delete_recipe_item,
    get_recipe_item,
    list_recipe_items,
    update_recipe_item,
)
from app.services.s3_service import (  # noqa: E402
    generate_presigned_get_url,
    upload_private_media,
    validate_upload,
)
from app.services.transcribe_service import (  # noqa: E402
    extract_word_timestamps,
    get_transcription_status,
    start_transcription_job,
)


def _settings(**overrides) -> Settings:
    defaults = dict(
        aws_region="us-east-1",
        aws_profile=None,
        bedrock_model_id="anthropic.claude-3-5-sonnet-20241022-v2:0",
        s3_bucket_name="dadis-kitchen-test-bucket",
        s3_presigned_url_expiry_seconds=900,
        dynamodb_table_name="dadis-kitchen-recipes",
        max_upload_mb=25,
        allowed_origins=["http://localhost:5173"],
        request_timeout_seconds=60,
    )
    defaults.update(overrides)
    return Settings(**defaults)


class TestS3ServiceOffline(unittest.TestCase):
    def test_validate_upload_rejects_bad_type(self):
        with self.assertRaises(ValueError):
            validate_upload("application/x-msdownload", 1024, 25)

    def test_validate_upload_rejects_oversize(self):
        with self.assertRaises(ValueError):
            validate_upload("audio/webm", 26 * 1024 * 1024, 25)

    def test_upload_private_media_and_presign(self):
        mock_s3 = MagicMock()
        mock_s3.generate_presigned_url.return_value = "https://example.com/presigned"
        res = upload_private_media(
            _settings(),
            io.BytesIO(b"fake-audio-bytes"),
            "dadi.webm",
            "audio/webm",
            16,
            prefix="audio",
            s3_client=mock_s3,
        )
        self.assertTrue(res["object_key"].startswith("audio/"))
        self.assertEqual(res["presigned_url"], "https://example.com/presigned")
        mock_s3.upload_fileobj.assert_called_once()

    def test_presign_rejects_path_traversal(self):
        with self.assertRaises(ValueError):
            generate_presigned_get_url(_settings(), "../secret.txt", s3_client=MagicMock())


class TestTranscribeServiceOffline(unittest.TestCase):
    def test_start_transcription_job_multilingual(self):
        mock_client = MagicMock()
        mock_client.start_transcription_job.return_value = {
            "TranscriptionJob": {
                "TranscriptionJobName": "dadis-kitchen-123",
                "TranscriptionJobStatus": "IN_PROGRESS",
            }
        }
        res = start_transcription_job(
            _settings(),
            "s3://dadis-kitchen-test-bucket/audio/test.webm",
            media_format="webm",
            identify_multiple_languages=True,
            transcribe_client=mock_client,
        )
        self.assertEqual(res["status"], "IN_PROGRESS")
        call_kwargs = mock_client.start_transcription_job.call_args.kwargs
        self.assertTrue(call_kwargs["IdentifyMultipleLanguages"])
        self.assertIn("hi-IN", call_kwargs["LanguageOptions"])

    def test_extract_word_timestamps_and_poll(self):
        sample_payload = {
            "results": {
                "transcripts": [{"transcript": "Thoda sa ghee"}],
                "items": [
                    {
                        "type": "pronunciation",
                        "start_time": "0.10",
                        "end_time": "0.45",
                        "alternatives": [{"content": "Thoda", "confidence": "0.95"}],
                    },
                    {
                        "type": "punctuation",
                        "alternatives": [{"content": ",", "confidence": "0.0"}],
                    },
                ],
            }
        }
        words = extract_word_timestamps(sample_payload)
        self.assertEqual(len(words), 1)
        self.assertEqual(words[0]["word"], "Thoda")
        self.assertEqual(words[0]["start_time"], 0.1)

        mock_client = MagicMock()
        mock_client.get_transcription_job.return_value = {
            "TranscriptionJob": {
                "TranscriptionJobName": "job-1",
                "TranscriptionJobStatus": "COMPLETED",
                "LanguageCode": "hi-IN",
                "Transcript": {"TranscriptFileUri": "https://example.com/t.json"},
                "Media": {"MediaFileUri": "s3://b/audio/a.webm"},
            }
        }
        status = get_transcription_status(
            _settings(),
            "job-1",
            transcribe_client=mock_client,
            transcript_fetcher=lambda _url: sample_payload,
        )
        self.assertEqual(status["transcript"], "Thoda sa ghee")
        self.assertEqual(len(status["word_timestamps"]), 1)


class TestDynamoDBServiceOffline(unittest.TestCase):
    def test_crud_operations(self):
        store = {}
        mock_table = MagicMock()
        mock_table.put_item.side_effect = lambda Item: store.__setitem__(Item["id"], Item)
        mock_table.get_item.side_effect = lambda Key: {"Item": store[Key["id"]]} if Key["id"] in store else {}
        mock_table.scan.side_effect = lambda Limit=100: {"Items": list(store.values())[:Limit]}
        mock_table.delete_item.side_effect = lambda Key: store.pop(Key["id"], None)

        created = create_recipe_item(_settings(), {"id": "r1", "title": "Gajar Halwa"}, table=mock_table)
        self.assertEqual(created["title"], "Gajar Halwa")

        fetched = get_recipe_item(_settings(), "r1", table=mock_table)
        self.assertEqual(fetched["id"], "r1")

        updated = update_recipe_item(_settings(), "r1", {"title": "Winter Gajar Halwa"}, table=mock_table)
        self.assertEqual(updated["title"], "Winter Gajar Halwa")

        items = list_recipe_items(_settings(), table=mock_table)
        self.assertEqual(len(items), 1)

        self.assertTrue(delete_recipe_item(_settings(), "r1", table=mock_table))
        self.assertFalse(delete_recipe_item(_settings(), "r1", table=mock_table))


if __name__ == "__main__":
    unittest.main()
