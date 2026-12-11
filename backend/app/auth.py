from datetime import datetime, timedelta, timezone
from functools import wraps
import jwt
from flask import current_app, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash
from .extensions import db
from .models import User

# Role-Based Access Control permissions matrix
ROLE_PERMISSIONS = {
    "owner": {
        "view_dashboard", "view_finance", "manage_finance", "manage_coconut",
        "manage_copra", "manage_transport", "manage_parties", "view_ai",
        "manage_ai", "manage_users", "backup_restore", "view_audit",
    },
    "manager": {
        "view_dashboard", "view_finance", "manage_finance", "manage_coconut",
        "manage_copra", "manage_transport", "manage_parties", "view_ai",
        "manage_ai", "view_audit",
    },
    "accountant": {
        "view_dashboard", "view_finance", "manage_finance", "manage_parties",
        "view_ai", "view_audit",
    },
    "operator": {
        "view_dashboard", "manage_coconut", "manage_copra", "manage_transport",
        "manage_parties", "view_ai",
    },
    "driver": {
        "view_transport", "update_trip_status",
    },
}


def get_permissions_for_role(role: str) -> set[str]:
    return ROLE_PERMISSIONS.get(role, set())


def has_permission(user: User, permission: str) -> bool:
    if not user or not user.is_active:
        return False
    return permission in get_permissions_for_role(user.role)


def hash_password(password: str) -> str:
    return generate_password_hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "username": user.username,
        "role": user.role,
        "iat": now,
        "exp": now + current_app.config["JWT_ACCESS_EXPIRES"],
    }
    return jwt.encode(payload, current_app.config["JWT_SECRET_KEY"], algorithm="HS256")


def decode_token(token: str) -> dict:
    return jwt.decode(
        token,
        current_app.config["JWT_SECRET_KEY"],
        algorithms=["HS256"],
    )


def require_auth(permission: str | None = None, roles: list[str] | None = None):
    """Decorator enforcing JWT authentication and optional permission or role checks."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            auth_header = request.headers.get("Authorization", "")
            if not auth_header.startswith("Bearer "):
                return jsonify({"error": "Authentication required"}), 401
            token = auth_header.split(" ", 1)[1].strip()
            try:
                payload = decode_token(token)
                user = db.session.get(User, int(payload["sub"]))
            except jwt.ExpiredSignatureError:
                return jsonify({"error": "Session expired, please log in again"}), 401
            except Exception:
                return jsonify({"error": "Invalid authentication token"}), 401

            if not user or not user.is_active:
                return jsonify({"error": "User account inactive or not found"}), 401

            if roles and user.role not in roles:
                return jsonify({"error": "Insufficient role privileges"}), 403

            if permission and not has_permission(user, permission):
                return jsonify({"error": f"Permission '{permission}' denied for role '{user.role}'"}), 403

            g.current_user = user
            g.permissions = sorted(get_permissions_for_role(user.role))
            return fn(*args, **kwargs)

        return wrapper

    return decorator
