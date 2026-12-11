import json
from flask import g, request
from ..extensions import db
from ..models import AuditLog


def log_audit(action: str, entity_type: str, entity_id=None, details: dict | None = None, user=None):
    """Persist an audit log entry inside the active or new session transaction."""
    actor = user or getattr(g, "current_user", None)
    entry = AuditLog(
        user_id=actor.id if actor else None,
        username=actor.username if actor else "system",
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        details_json=json.dumps(details or {}, default=str),
        ip_address=request.remote_addr if request else None,
    )
    db.session.add(entry)
