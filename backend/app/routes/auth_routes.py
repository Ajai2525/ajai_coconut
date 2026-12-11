from datetime import datetime, timezone
from flask import Blueprint, g, jsonify, request
from ..auth import create_access_token, get_permissions_for_role, hash_password, require_auth, verify_password
from ..extensions import db
from ..models import SUPPORTED_LANGUAGES, User
from ..utils.audit import log_audit

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    username_or_email = (data.get("username") or "").strip()
    password = data.get("password") or ""
    if not username_or_email or not password:
        return jsonify({"error": "Username/email and password are required"}), 400

    user = User.query.filter(
        (User.username == username_or_email) | (User.email == username_or_email)
    ).first()
    if not user or not verify_password(user.password_hash, password):
        log_audit("login_failed", "user", username_or_email, {"reason": "invalid_credentials"})
        db.session.commit()
        return jsonify({"error": "Invalid username or password"}), 401

    if not user.is_active:
        return jsonify({"error": "Account is deactivated. Contact administrator."}), 403

    user.last_login_at = datetime.now(timezone.utc)
    log_audit("login_success", "user", user.id, {"role": user.role}, user=user)
    db.session.commit()

    token = create_access_token(user)
    return jsonify({
        "access_token": token,
        "user": user.to_dict(),
        "permissions": sorted(get_permissions_for_role(user.role)),
    })


@auth_bp.get("/me")
@require_auth()
def me():
    return jsonify({
        "user": g.current_user.to_dict(),
        "permissions": g.permissions,
    })


@auth_bp.patch("/language")
@require_auth()
def update_language():
    data = request.get_json(silent=True) or {}
    lang = (data.get("language") or "en").strip().lower()
    if lang not in SUPPORTED_LANGUAGES:
        return jsonify({"error": f"Unsupported language '{lang}'"}), 400
    g.current_user.preferred_language = lang
    db.session.commit()
    return jsonify({"preferred_language": lang})


@auth_bp.post("/change-password")
@require_auth()
def change_password():
    data = request.get_json(silent=True) or {}
    current_pw = data.get("current_password") or ""
    new_pw = data.get("new_password") or ""
    if len(new_pw) < 6:
        return jsonify({"error": "New password must be at least 6 characters"}), 400
    if not verify_password(g.current_user.password_hash, current_pw):
        return jsonify({"error": "Current password is incorrect"}), 400
    g.current_user.password_hash = hash_password(new_pw)
    log_audit("password_changed", "user", g.current_user.id)
    db.session.commit()
    return jsonify({"message": "Password updated successfully"})
