"""RESPONDA Priority Rules Unit Tests (Phase 4).

Tests PROJECT.md §8:
1. EMERGENCY: warning signs or severe breathing difficulty.
2. PRIORITY_REVIEW: mild breathing, cough >= 14 days, or fever with age 65+.
3. MANUAL_REVIEW: age < 18, quality REVIEW_REQUIRED, or analysis failure/unavailable.
4. ROUTINE: fallback when no rule matches.
5. Highest tier wins.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.models.entities import AnalysisState, PriorityTier, QualityStatus
from app.services.priority_rules import evaluate_priority


def test_emergency_warning_sign_wins():
    tier, reasons = evaluate_priority(
        symptoms={"age_group": "18-39", "breathing_difficulty": "Mild"},
        emergency_flags=["Coughing up blood"],
    )
    assert tier == PriorityTier.EMERGENCY
    assert any("Coughing up blood" in r for r in reasons)


def test_severe_breathing_is_emergency():
    tier, _ = evaluate_priority(
        symptoms={"age_group": "18-39", "breathing_difficulty": "Severe"},
        emergency_flags=[],
    )
    assert tier == PriorityTier.EMERGENCY


def test_mild_breathing_is_priority_review():
    tier, _ = evaluate_priority(
        symptoms={"age_group": "18-39", "breathing_difficulty": "Mild"},
        emergency_flags=[],
    )
    assert tier == PriorityTier.PRIORITY_REVIEW


def test_cough_14_days_is_priority_review():
    tier, _ = evaluate_priority(
        symptoms={"age_group": "18-39", "cough": True, "duration": "2 weeks"},
        emergency_flags=[],
    )
    assert tier == PriorityTier.PRIORITY_REVIEW


def test_fever_65_plus_is_priority_review():
    tier, _ = evaluate_priority(
        symptoms={"age_group": "65+", "fever": True},
        emergency_flags=[],
    )
    assert tier == PriorityTier.PRIORITY_REVIEW


def test_under_18_is_manual_review():
    tier, reasons = evaluate_priority(
        symptoms={"age_group": "Under 18", "cough": True},
        emergency_flags=[],
    )
    assert tier == PriorityTier.MANUAL_REVIEW
    assert any("under 18" in r.lower() for r in reasons)


def test_review_required_quality_is_manual_review():
    tier, _ = evaluate_priority(
        symptoms={"age_group": "18-39", "cough": True},
        emergency_flags=[],
        quality_status=QualityStatus.REVIEW_REQUIRED,
    )
    assert tier == PriorityTier.MANUAL_REVIEW


def test_analysis_failed_is_manual_review():
    tier, _ = evaluate_priority(
        symptoms={"age_group": "18-39"},
        emergency_flags=[],
        analysis_state=AnalysisState.FAILED,
    )
    assert tier == PriorityTier.MANUAL_REVIEW


def test_routine_fallback():
    tier, reasons = evaluate_priority(
        symptoms={"age_group": "18-39", "cough": True, "duration": "3 days"},
        emergency_flags=[],
    )
    assert tier == PriorityTier.ROUTINE
    assert any("Routine does not mean healthy" in r for r in reasons)
