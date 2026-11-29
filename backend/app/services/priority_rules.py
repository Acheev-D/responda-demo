"""RESPONDA Clinical Priority Engine (Rule-Based, Not AI).

Rules are DRAFT and must be reviewed by a qualified clinician before real-world use
(PROJECT.md §8):
1. EMERGENCY: any configured warning sign or severe breathing difficulty.
2. PRIORITY_REVIEW: mild breathing difficulty; cough >= 14 days; fever with age 65+.
3. MANUAL_REVIEW: quality uncertain (REVIEW_REQUIRED), analysis failed/unavailable, or age <18.
4. ROUTINE: no rule matched (does not mean healthy).

Highest tier wins. AI scores can NEVER lower a tier.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

from app.models.entities import AnalysisState, PriorityTier, QualityStatus


TIER_RANK = {
    PriorityTier.EMERGENCY: 4,
    PriorityTier.PRIORITY_REVIEW: 3,
    PriorityTier.MANUAL_REVIEW: 2,
    PriorityTier.ROUTINE: 1,
}


def _parse_duration_days(duration_str: Optional[str]) -> int:
    """Best-effort parse of symptom duration string into days."""
    if not duration_str:
        return 0
    text = str(duration_str).lower().strip()
    m = re.search(r"(\d+)", text)
    if not m:
        return 0
    val = int(m.group(1))
    if "week" in text or "wk" in text:
        return val * 7
    if "month" in text or "mo" in text:
        return val * 30
    return val


def evaluate_priority(
    symptoms: Dict[str, Any],
    emergency_flags: List[str],
    quality_status: Optional[QualityStatus] = None,
    analysis_state: Optional[AnalysisState] = None,
) -> Tuple[PriorityTier, List[str]]:
    """
    Compute priority tier and explicit human-readable reasons.
    Highest matching tier wins. AI scores are NOT an input and cannot lower a tier.
    """
    matched_tiers: List[Tuple[PriorityTier, str]] = []

    # 1. EMERGENCY rules
    if emergency_flags:
        matched_tiers.append(
            (PriorityTier.EMERGENCY, f"Emergency warning sign(s): {', '.join(emergency_flags)}")
        )
    if symptoms.get("breathing_difficulty") == "Severe":
        matched_tiers.append((PriorityTier.EMERGENCY, "Severe breathing difficulty reported"))

    # 2. PRIORITY_REVIEW draft rules
    if symptoms.get("breathing_difficulty") == "Mild":
        matched_tiers.append((PriorityTier.PRIORITY_REVIEW, "Mild breathing difficulty reported (draft rule)"))

    duration_days = _parse_duration_days(symptoms.get("duration"))
    if symptoms.get("cough") and duration_days >= 14:
        matched_tiers.append(
            (PriorityTier.PRIORITY_REVIEW, f"Cough lasting >= 14 days ({duration_days}d) (draft rule)")
        )

    age_group = str(symptoms.get("age_group", ""))
    if symptoms.get("fever") and "65" in age_group:
        matched_tiers.append(
            (PriorityTier.PRIORITY_REVIEW, "Fever in 65+ age group (draft rule)")
        )

    # 3. MANUAL_REVIEW safety routing rules
    if "18" in age_group and ("under" in age_group.lower() or "<" in age_group):
        matched_tiers.append(
            (PriorityTier.MANUAL_REVIEW, "Patient under 18: adult-trained model requires manual clinician review")
        )

    if quality_status == QualityStatus.REVIEW_REQUIRED:
        matched_tiers.append(
            (PriorityTier.MANUAL_REVIEW, "Image technical quality requires manual clinician review")
        )

    if analysis_state in (
        AnalysisState.FAILED,
        AnalysisState.MODEL_UNAVAILABLE,
        AnalysisState.REQUIRES_PROFESSIONAL_REVIEW,
    ):
        matched_tiers.append(
            (PriorityTier.MANUAL_REVIEW, f"AI analysis state ({analysis_state.value}) requires manual review")
        )

    # 4. ROUTINE fallback
    if not matched_tiers:
        return (
            PriorityTier.ROUTINE,
            ["No urgent priority rule matched (Routine does not mean healthy)"],
        )

    # Highest tier wins
    highest_tier = max(matched_tiers, key=lambda item: TIER_RANK[item[0]])[0]
    reasons = [reason for _, reason in matched_tiers]
    return highest_tier, reasons
