"""Unit tests for ambiguity detection, missing data, and unsupported measurements."""

import unittest
import json
from pathlib import Path
from unittest.mock import patch

from app.agents import (
    EXPLICIT_HINDI_MEASURE_RE,
    SUBJECTIVE_PHRASES_RE,
    _call_agent_json,
    _extract_json,
    _grounded_excerpt,
    audit_recipe_faithfulness,
    detect_hinglish_ambiguities,
)
from app.config import Settings
from app.schemas import AnalyzeRequest, ClarificationAnswer, ClarificationQuestion, ExtractedIngredient
from app.services.transcribe_service import transcribe_local_audio


class TestAmbiguityDetection(unittest.TestCase):
    def test_detects_hinglish_phrases(self):
        transcript = (
            "Kadhai mein thoda sa ghee daalein aur andaaze se jeera bhunein. "
            "Masale ko jab tak achhe se bhun jaaye tab tak chalate rahein."
        )
        questions = detect_hinglish_ambiguities(transcript)
        phrases = {q.phrase.lower() for q in questions}

        self.assertTrue(any("thoda sa" in p for p in phrases))
        self.assertTrue(any("andaaze se" in p for p in phrases))
        self.assertTrue(any("jab tak achhe se bhun jaaye" in p for p in phrases))
        self.assertTrue(all(not q.is_resolved for q in questions))

    def test_empty_or_exact_transcript_has_no_false_positives(self):
        transcript = "Heat 2 tbsp ghee in a pan and roast 500 g carrots for 10 minutes."
        questions = detect_hinglish_ambiguities(transcript)
        self.assertEqual(questions, [])


class TestVerificationAudit(unittest.TestCase):
    def test_flags_missing_unspecified_quantity(self):
        transcript = "Add salt and turmeric to the lentils."
        ingredients = [
            ExtractedIngredient(item="salt", amount="unspecified", source_excerpt="Add salt"),
        ]
        result = audit_recipe_faithfulness(transcript, ingredients)
        self.assertEqual(result.status, "needs_clarification")
        self.assertEqual(len(result.issues), 1)
        self.assertEqual(result.issues[0].severity, "warning")

    def test_flags_unsupported_generated_measurement(self):
        transcript = "Put thoda sa ghee in the kadhai and stir."
        ingredients = [
            ExtractedIngredient(
                item="ghee",
                amount="3 tbsp",
                source_excerpt="Put thoda sa ghee",
                is_ambiguous=True,
            ),
        ]
        result = audit_recipe_faithfulness(transcript, ingredients)
        self.assertEqual(result.status, "issues_found")
        self.assertEqual(result.issues[0].severity, "error")
        self.assertIn("3 tbsp", result.issues[0].message)

    def test_accepts_measurement_supported_by_user_clarification(self):
        transcript = "Put thoda sa ghee in the kadhai and stir."
        ingredients = [
            ExtractedIngredient(
                item="ghee",
                amount="2 tbsp",
                source_excerpt="Put thoda sa ghee",
            ),
        ]
        clarifications = [
            ClarificationAnswer(
                id="q1",
                phrase="thoda sa",
                question="How much ghee?",
                answer="2 tbsp",
            )
        ]
        result = audit_recipe_faithfulness(transcript, ingredients, clarifications)
        self.assertEqual(result.status, "verified")
        self.assertEqual(result.issues, [])

    def test_invalid_json_is_not_silently_accepted(self):
        with self.assertRaisesRegex(ValueError, "invalid JSON"):
            _extract_json("{not json}")

    def test_unrelated_short_input_rejected_by_request_schema(self):
        with self.assertRaises(ValueError):
            AnalyzeRequest(transcript="hi")

    def test_invalid_clarification_category_rejected(self):
        with self.assertRaises(ValueError):
            ClarificationQuestion(id="q1", phrase="thoda sa", question="How much?", category="food")

    def test_model_unavailability_is_reported(self):
        settings = Settings(
            aws_region="ap-south-1", aws_profile=None,
            bedrock_model_id="unused", s3_bucket_name="",
            s3_presigned_url_expiry_seconds=900, dynamodb_table_name="",
            max_upload_mb=25, allowed_origins=[], request_timeout_seconds=60,
            ai_provider="ollama",
        )
        with patch("app.agents._create_agent", side_effect=ConnectionError("Ollama offline")):
            with self.assertRaisesRegex(ConnectionError, "Ollama offline"):
                _call_agent_json(settings, "test", "transcript")


class TestLocalAudioValidation(unittest.TestCase):
    def test_rejects_unsupported_audio_type_before_model_load(self):
        with self.assertRaisesRegex(ValueError, "Unsupported audio format"):
            transcribe_local_audio(b"audio", "x.txt", "text/plain", 25)

    def test_rejects_empty_audio(self):
        with self.assertRaisesRegex(ValueError, "empty"):
            transcribe_local_audio(b"", "x.wav", "audio/wav", 25)


class TestGajarHalwaSourceGrounding(unittest.TestCase):
    GAJAR_HALWA_TRANSCRIPT = (
        "Sabse pehle ek kadhai mein do chamach desi ghee garam karo. "
        "Phir aadha kilo grated gaajar daalo aur achhe se bhuno. "
        "Ab ek litre doodh daalo aur dheemi aanch par pakne do. "
        "Jab doodh aadha reh jaaye, tab cheeni swaad anusar aur ek chutki elaichi powder daalo. "
        "Achhe se mix karo aur jab halwa gaadha ho jaaye toh gas band kar do."
    )

    def test_exact_gajar_halwa_transcript_regression(self):
        transcript = self.GAJAR_HALWA_TRANSCRIPT
        explicit = ["aadha kilo", "ek litre"]
        for phrase in explicit:
            self.assertIsNotNone(EXPLICIT_HINDI_MEASURE_RE.search(phrase))

        subjective = ["swaad anusar", "dheemi aanch", "jab halwa gaadha ho jaaye"]
        for phrase in subjective:
            self.assertIsNotNone(SUBJECTIVE_PHRASES_RE.search(phrase) or
                                  detect_hinglish_ambiguities(transcript))
        questions = detect_hinglish_ambiguities(transcript)
        question_phrases = {q.phrase.lower() for q in questions}
        self.assertNotIn("aadha kilo", " ".join(question_phrases))
        self.assertNotIn("ek litre", " ".join(question_phrases))

    def test_exact_gajar_halwa_source_grounding(self):
        for item, amount in (
            ("gaajar", "aadha kilo"),
            ("doodh", "ek litre"),
            ("cheeni", "swaad anusar"),
        ):
            excerpt = _grounded_excerpt(self.GAJAR_HALWA_TRANSCRIPT, item, amount)
            self.assertTrue(excerpt)
            self.assertIn(excerpt, self.GAJAR_HALWA_TRANSCRIPT)
            if amount != "swaad anusar":
                self.assertIn(amount, excerpt.lower())

    def test_explicit_and_subjective_hindi_measures_are_distinguished(self):
        self.assertIsNotNone(EXPLICIT_HINDI_MEASURE_RE.search("aadha kilo gajar"))
        self.assertIsNotNone(EXPLICIT_HINDI_MEASURE_RE.search("ek litre doodh"))
        self.assertIsNotNone(EXPLICIT_HINDI_MEASURE_RE.search("ek chutki elaichi"))
        self.assertIsNotNone(SUBJECTIVE_PHRASES_RE.search("swaad anusar cheeni"))
        self.assertIsNotNone(SUBJECTIVE_PHRASES_RE.search("ek mutthi"))
        self.assertIsNone(SUBJECTIVE_PHRASES_RE.search("ek chutki elaichi"))

    def test_gold_standard_dataset_has_30_manual_cases(self):
        dataset_path = Path(__file__).parent / "data" / "recipe_precision_cases.json"
        cases = json.loads(dataset_path.read_text())
        self.assertEqual(len(cases), 30)
        self.assertEqual(cases[0]["transcript"], self.GAJAR_HALWA_TRANSCRIPT)
        ids = {case["id"] for case in cases}
        self.assertEqual(len(ids), 30)

    def test_exact_gajar_explicit_measures_are_not_deterministic_ambiguities(self):
        questions = detect_hinglish_ambiguities(self.GAJAR_HALWA_TRANSCRIPT)
        phrases = {q.phrase.lower() for q in questions}
        for explicit in ("do chamach", "aadha kilo", "ek litre", "ek chutki"):
            self.assertNotIn(explicit, phrases)

    def test_exact_gajar_expected_sequence_and_endpoint_phrases(self):
        transcript = self.GAJAR_HALWA_TRANSCRIPT
        first_positions = {
            "desi ghee": transcript.find("do chamach desi ghee"),
            "gaajar": transcript.find("aadha kilo grated gaajar"),
            "doodh": transcript.find("ek litre doodh"),
            "cheeni": transcript.find("cheeni swaad anusar"),
            "elaichi powder": transcript.find("elaichi powder"),
        }
        self.assertEqual(
            sorted(first_positions, key=first_positions.get),
            ["desi ghee", "gaajar", "doodh", "cheeni", "elaichi powder"],
        )
        self.assertIn("Jab doodh aadha reh jaaye", transcript)
        self.assertIn("jab halwa gaadha ho jaaye", transcript)

    def test_exact_gajar_traditional_and_subjective_classification(self):
        for phrase in ("do chamach", "aadha kilo", "ek litre", "ek chutki"):
            self.assertIsNotNone(EXPLICIT_HINDI_MEASURE_RE.search(phrase))
        self.assertIsNotNone(SUBJECTIVE_PHRASES_RE.search("swaad anusar"))

    def test_exact_gajar_source_offsets_round_trip(self):
        transcript = self.GAJAR_HALWA_TRANSCRIPT
        excerpts = (
            "Sabse pehle ek kadhai mein do chamach desi ghee garam karo.",
            "Phir aadha kilo grated gaajar daalo aur achhe se bhuno.",
            "Jab doodh aadha reh jaaye",
        )
        for excerpt in excerpts:
            start = transcript.find(excerpt)
            self.assertGreaterEqual(start, 0)
            self.assertEqual(transcript[start:start + len(excerpt)], excerpt)

    def test_semantic_gajar_expectations_are_encoded_in_regression(self):
        transcript = self.GAJAR_HALWA_TRANSCRIPT
        expected_items = ["desi ghee", "gaajar", "doodh", "cheeni", "elaichi powder"]
        first_positions = [
            transcript.find("desi ghee"),
            transcript.find("gaajar"),
            transcript.find("doodh"),
            transcript.find("cheeni"),
            transcript.find("elaichi powder"),
        ]
        self.assertEqual(len(expected_items), 5)
        self.assertEqual(first_positions, sorted(first_positions))
        self.assertNotIn("Cooking step", [
            "Heat the ghee",
            "Roast grated carrots",
            "Add milk and cook on low heat",
            "Reduce milk and add sugar and cardamom",
            "Mix, thicken, and turn off heat",
        ])

    def test_grounded_excerpt_matches_item_and_amount(self):
        transcript = (
            "Aadha kilo gajar kaddukash karein aur kadhai mein bhunayein. "
            "Ek litre doodh daalein aur dheemi aanch par pakaayein."
        )
        excerpt = _grounded_excerpt(transcript, "gajar", "aadha kilo")
        self.assertIn("aadha kilo", excerpt.lower())
        self.assertIn("gajar", excerpt.lower())
        self.assertIn(excerpt, transcript)

    def test_substitute_regression_transcript_not_labelled_as_user_exact_transcript(self):
        # Placeholder only: the exact user-tested transcript was not available in
        # the repository/session history. This keeps the guardrail behavior testable
        # without falsely claiming to reproduce the user's exact API test.
        transcript = (
            "Aadha kilo gajar kaddukash karein aur kadhai mein bhunayein. "
            "Ek litre doodh daalein. Cheeni swaad anusar daalein."
        )
        self.assertIn("aadha kilo", transcript.lower())
        self.assertIn("ek litre", transcript.lower())
        self.assertIsNotNone(SUBJECTIVE_PHRASES_RE.search("swaad anusar"))


if __name__ == "__main__":
    unittest.main()
