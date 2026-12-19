"""Unit tests for ambiguity detection, missing data, and unsupported measurements."""

import unittest

from app.agents import audit_recipe_faithfulness, detect_hinglish_ambiguities
from app.schemas import ClarificationAnswer, ExtractedIngredient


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


if __name__ == "__main__":
    unittest.main()
