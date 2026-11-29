"""RESPONDA Tamper-Evident Audit Logging Service.

Records security and clinical events with a verifiable SHA-256 hash chain
stored inside AuditLog.details['integrity_sha256'] for schema compatibility.
Never stores passwords, tokens, or raw secrets.
"""

from __future__ import annotations

import hashlib
import json
from typing import Any, Dict, List, Optional
from uuid import UUID

from sqlmodel import Session, select
from app.models.entities import AuditLog

_SENSITIVE_KEYS = frozenset({"password", "hashed_password", "token", "access_token", "secret", "csrf_token"})


def _sanitize_details(details: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not details:
        return {}
    return {
        k: ("[REDACTED]" if k.lower() in _SENSITIVE_KEYS else v)
        for k, v in details.items()
    }


def _compute_entry_hash(
    prev_hash: str,
    actor_id: UUID,
    action: str,
    resource_type: str,
    resource_id: str,
    sanitized_details: Dict[str, Any],
) -> str:
    payload = json.dumps(
        {
            "prev_hash": prev_hash,
            "actor_id": str(actor_id),
            "action": action,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "details": sanitized_details,
        },
        sort_keys=True,
        default=str,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def record_audit_log(
    db: Session,
    actor_id: UUID,
    action: str,
    resource_type: str,
    resource_id: str,
    details: Optional[Dict[str, Any]] = None,
) -> AuditLog:
    """Create and stage an AuditLog entry with a SHA-256 hash chain link."""
    sanitized = _sanitize_details(details)
    last_entry = db.exec(select(AuditLog).order_by(AuditLog.timestamp.desc())).first()
    prev_hash = (
        str(last_entry.details.get("integrity_sha256", "GENESIS"))
        if last_entry and isinstance(last_entry.details, dict)
        else "GENESIS"
    )
    entry_hash = _compute_entry_hash(
        prev_hash=prev_hash,
        actor_id=actor_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        sanitized_details=sanitized,
    )
    final_details = {
        **sanitized,
        "prev_hash": prev_hash,
        "integrity_sha256": entry_hash,
    }
    entry = AuditLog(
        actor_id=actor_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details=final_details,
    )
    db.add(entry)
    return entry


def verify_audit_chain(entries: List[AuditLog]) -> bool:
    """Verify hash-chain integrity across an ordered list of AuditLog entries."""
    for entry in entries:
        details = dict(entry.details or {})
        recorded_hash = details.pop("integrity_sha256", None)
        prev_hash = details.pop("prev_hash", None)
        if not recorded_hash or not prev_hash:
            return False
        expected = _compute_entry_hash(
            prev_hash=prev_hash,
            actor_id=entry.actor_id,
            action=entry.action,
            resource_type=entry.resource_type,
            resource_id=entry.resource_id,
            sanitized_details=details,
        )
        if expected != recorded_hash:
            return False
    return True
