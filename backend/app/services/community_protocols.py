"""RESPONDA Community Care — Versioned Bilingual Questionnaire & Triage Protocol Engine.

IMPORTANT GOVERNANCE NOTICE:
- All protocols here are marked 'v1.0-demo' (Demonstration-Only).
- They must undergo qualified clinician review before real-world clinical deployment.
- Respiratory chest X-ray AI is NEVER applied to skin, wound, or eye images.
- Missing or conflicting required answers route safely to MANUAL_REVIEW.
"""

from __future__ import annotations

from typing import Any, Dict, List, Tuple
from app.models.entities import CommunityCondition, UrgencyTier

COMMUNITY_PROTOCOLS: Dict[str, Dict[str, Any]] = {
    "respiratory": {
        "condition": "respiratory",
        "protocol_version": "v1.0-demo",
        "validated": False,
        "notice_en": "Demonstration protocol only — not a medical diagnosis.",
        "notice_hi": "केवल प्रदर्शन प्रोटोकॉल — यह चिकित्सीय निदान नहीं है।",
        "title_en": "Respiratory Concerns",
        "title_hi": "श्वसन संबंधी समस्याएँ",
        "questions": [
            {
                "id": "severe_breathing",
                "type": "yes_no",
                "required": True,
                "red_flag": True,
                "label_en": "Severe difficulty breathing, chest pain, or bluish lips?",
                "label_hi": "क्या सांस लेने में गंभीर कठिनाई, सीने में दर्द या होंठ नीले पड़ रहे हैं?",
            },
            {
                "id": "cough",
                "type": "yes_no",
                "required": True,
                "label_en": "Does the patient have a cough?",
                "label_hi": "क्या मरीज को खांसी है?",
            },
            {
                "id": "duration_days",
                "type": "choice",
                "required": True,
                "options": ["< 3 days", "3-13 days", ">= 14 days"],
                "label_en": "How long have symptoms lasted?",
                "label_hi": "लक्षण कितने दिनों से हैं?",
            },
            {
                "id": "fever",
                "type": "yes_no",
                "required": True,
                "label_en": "Is fever present?",
                "label_hi": "क्या बुखार है?",
            },
        ],
    },
    "skin": {
        "condition": "skin",
        "protocol_version": "v1.0-demo",
        "validated": False,
        "notice_en": "Demonstration protocol only — chest X-ray AI is not used for skin/wound photos.",
        "notice_hi": "केवल प्रदर्शन प्रोटोकॉल — त्वचा/घाव के लिए छाती एक्स-रे AI का उपयोग नहीं किया जाता।",
        "title_en": "Skin & Wound Concerns",
        "title_hi": "त्वचा और घाव की समस्याएँ",
        "questions": [
            {
                "id": "spreading_redness_fever",
                "type": "yes_no",
                "required": True,
                "red_flag": True,
                "label_en": "Rapidly spreading redness, severe pain, or high fever with wound?",
                "label_hi": "क्या घाव के साथ तेजी से फैलती लालिमा, तेज दर्द या तेज बुखार है?",
            },
            {
                "id": "pus_or_swelling",
                "type": "yes_no",
                "required": True,
                "label_en": "Is there pus discharge or warm swelling?",
                "label_hi": "क्या मवाद या गर्म सूजन है?",
            },
            {
                "id": "duration_days",
                "type": "choice",
                "required": True,
                "options": ["< 3 days", "3-7 days", "> 7 days"],
                "label_en": "How long has the skin/wound issue been present?",
                "label_hi": "त्वचा/घाव की समस्या कितने समय से है?",
            },
        ],
    },
    "eye": {
        "condition": "eye",
        "protocol_version": "v1.0-demo",
        "validated": False,
        "notice_en": "Demonstration protocol only — chest X-ray AI is not used for eye photos.",
        "notice_hi": "केवल प्रदर्शन प्रोटोकॉल — आँखों की फ़ोटो के लिए छाती एक्स-रे AI का उपयोग नहीं किया जाता।",
        "title_en": "Eye Concerns",
        "title_hi": "आँखों की समस्याएँ",
        "questions": [
            {
                "id": "sudden_vision_loss_injury",
                "type": "yes_no",
                "required": True,
                "red_flag": True,
                "label_en": "Sudden vision loss, chemical splash, or severe eye injury/pain?",
                "label_hi": "क्या अचानक दृष्टि हानि, रसायन गिरना, या आँख में गंभीर चोट/दर्द है?",
            },
            {
                "id": "redness_discharge",
                "type": "yes_no",
                "required": True,
                "label_en": "Is there eye redness or sticky discharge?",
                "label_hi": "क्या आँख में लालिमा या चिपचिपा स्राव है?",
            },
            {
                "id": "light_sensitivity",
                "type": "yes_no",
                "required": True,
                "label_en": "Does bright light cause discomfort?",
                "label_hi": "क्या तेज रोशनी से आँखों में तकलीफ होती है?",
            },
        ],
    },
}


def evaluate_community_protocol(
    condition: CommunityCondition,
    answers: Dict[str, Any],
) -> Tuple[UrgencyTier, List[str], str]:
    """
    Deterministic protocol-based urgency evaluation.
    Returns (UrgencyTier, reasons, recommended_facility_level).
    """
    proto = COMMUNITY_PROTOCOLS.get(condition.value)
    if not proto:
        return UrgencyTier.MANUAL_REVIEW, ["Unsupported condition protocol"], "PHC"

    # Check required questions
    for q in proto["questions"]:
        if q.get("required") and q["id"] not in answers:
            return (
                UrgencyTier.MANUAL_REVIEW,
                [f"Incomplete protocol response ({q['id']} missing) — routed to manual review"],
                "PHC",
            )

    if condition == CommunityCondition.RESPIRATORY:
        if answers.get("severe_breathing") is True:
            return (
                UrgencyTier.EMERGENCY,
                ["Critical respiratory warning sign reported (demo protocol)"],
                "District Hospital / Emergency 112",
            )
        if answers.get("duration_days") == ">= 14 days" or (
            answers.get("cough") is True and answers.get("fever") is True
        ):
            return (
                UrgencyTier.URGENT,
                ["Prolonged cough (>= 14 days) or cough with fever requires prompt CHC/PHC evaluation"],
                "Community Health Centre (CHC)",
            )
        return (
            UrgencyTier.ROUTINE,
            ["No urgent respiratory red flags matched (Routine does not mean healthy)"],
            "Primary Health Centre (PHC)",
        )

    if condition == CommunityCondition.SKIN:
        if answers.get("spreading_redness_fever") is True:
            return (
                UrgencyTier.EMERGENCY,
                ["Rapidly spreading wound infection/fever warning sign reported (demo protocol)"],
                "District Hospital / Emergency 112",
            )
        if answers.get("pus_or_swelling") is True or answers.get("duration_days") == "> 7 days":
            return (
                UrgencyTier.URGENT,
                ["Possible localized wound infection or non-healing lesion"],
                "Community Health Centre (CHC)",
            )
        return (
            UrgencyTier.ROUTINE,
            ["No urgent skin/wound red flags matched"],
            "Primary Health Centre (PHC)",
        )

    if condition == CommunityCondition.EYE:
        if answers.get("sudden_vision_loss_injury") is True:
            return (
                UrgencyTier.EMERGENCY,
                ["Sudden vision loss or acute eye injury warning sign reported (demo protocol)"],
                "District Hospital / Emergency 112",
            )
        if answers.get("light_sensitivity") is True or answers.get("redness_discharge") is True:
            return (
                UrgencyTier.URGENT,
                ["Eye redness, discharge, or photophobia warrants prompt clinical eye exam"],
                "Community Health Centre (CHC)",
            )
        return (
            UrgencyTier.ROUTINE,
            ["No urgent eye red flags matched"],
            "Primary Health Centre (PHC)",
        )

    return UrgencyTier.MANUAL_REVIEW, ["Routed to manual review"], "PHC"
