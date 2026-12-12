import json
from datetime import datetime, timezone
from decimal import Decimal
from flask import Blueprint, Response, g, jsonify, request
from ..auth import hash_password, require_auth
from ..extensions import db
from ..models import (
    AuditLog,
    Batch,
    CoconutTransaction,
    CopraTransaction,
    Driver,
    Expense,
    Party,
    Payment,
    ProductStock,
    QualityAnalysis,
    StockMovement,
    Trip,
    User,
    Vehicle,
    to_float,
)
from ..utils.audit import log_audit
from ..utils.exporters import generate_qr_png_bytes

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/users")
@require_auth(permission="manage_users")
def list_users():
    return jsonify({"users": [u.to_dict() for u in User.query.order_by(User.id.asc()).all()]})


@admin_bp.post("/users")
@require_auth(permission="manage_users")
def create_user():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    email = (data.get("email") or "").strip().lower()
    full_name = (data.get("full_name") or "").strip()
    password = data.get("password") or ""
    role = (data.get("role") or "operator").strip().lower()
    if not username or not email or not full_name or len(password) < 6:
        return jsonify({"error": "username, email, full_name, and password (>=6 chars) are required"}), 400
    if role not in ("owner", "manager", "accountant", "operator", "driver"):
        return jsonify({"error": "Invalid role"}), 400
    if User.query.filter((User.username == username) | (User.email == email)).first():
        return jsonify({"error": "Username or email already exists"}), 400

    u = User(
        username=username,
        email=email,
        full_name=full_name,
        password_hash=hash_password(password),
        role=role,
        preferred_language=(data.get("preferred_language") or "en").strip(),
    )
    db.session.add(u)
    db.session.flush()
    log_audit("create_user", "user", u.id, {"username": username, "role": role})
    db.session.commit()
    return jsonify({"user": u.to_dict()}), 201


@admin_bp.patch("/users/<int:user_id>")
@require_auth(permission="manage_users")
def update_user(user_id):
    u = db.session.get(User, user_id)
    if not u:
        return jsonify({"error": "User not found"}), 404
    data = request.get_json(silent=True) or {}
    if "full_name" in data and (data["full_name"] or "").strip():
        u.full_name = data["full_name"].strip()
    if "email" in data and (data["email"] or "").strip():
        new_email = data["email"].strip().lower()
        existing = User.query.filter(User.email == new_email, User.id != u.id).first()
        if existing:
            return jsonify({"error": "Email already used by another account"}), 400
        u.email = new_email
    if "password" in data and data["password"]:
        if len(data["password"]) < 6:
            return jsonify({"error": "Password must be at least 6 characters"}), 400
        u.password_hash = hash_password(data["password"])
    if "role" in data and data["role"] in ("owner", "manager", "accountant", "operator", "driver"):
        u.role = data["role"]
    if "is_active" in data:
        if u.id == g.current_user.id and not bool(data["is_active"]):
            return jsonify({"error": "Cannot deactivate your own account"}), 400
        u.is_active = bool(data["is_active"])
    log_audit("update_user", "user", u.id, {"role": u.role, "is_active": u.is_active, "full_name": u.full_name})
    db.session.commit()
    return jsonify({"user": u.to_dict()})


@admin_bp.delete("/users/<int:user_id>")
@require_auth(permission="manage_users")
def delete_user(user_id):
    u = db.session.get(User, user_id)
    if not u:
        return jsonify({"error": "User not found"}), 404
    if u.id == g.current_user.id:
        return jsonify({"error": "Cannot delete your own currently logged-in account"}), 400
    if u.role == "owner" and u.is_active:
        other_active_owners = User.query.filter(
            User.role == "owner", User.is_active.is_(True), User.id != u.id
        ).count()
        if other_active_owners == 0:
            return jsonify({"error": "Cannot delete the last active owner account"}), 400

    from ..models import (
        AnomalyResolution,
        ExternalMarketPrice,
        OfflineSyncLog,
        PaymentReminderLog,
        WebsiteContent,
    )

    # Detach nullable user references before deleting so historical business records remain intact
    for model, col in [
        (CoconutTransaction, "created_by"),
        (CopraTransaction, "created_by"),
        (StockMovement, "created_by"),
        (Trip, "created_by"),
        (Payment, "created_by"),
        (Expense, "created_by"),
        (QualityAnalysis, "analyzed_by"),
        (AnomalyResolution, "resolved_by"),
        (PaymentReminderLog, "sent_by"),
        (ExternalMarketPrice, "verified_by"),
        (OfflineSyncLog, "synced_by"),
        (WebsiteContent, "updated_by"),
    ]:
        model.query.filter(getattr(model, col) == u.id).update({col: None}, synchronize_session=False)

    deleted_username = u.username
    db.session.delete(u)
    log_audit("delete_user", "user", user_id, {"username": deleted_username})
    db.session.commit()
    return jsonify({"deleted": True, "id": user_id, "username": deleted_username})


@admin_bp.get("/audit-logs")
@require_auth(permission="view_audit")
def list_audit_logs():
    limit = min(200, request.args.get("limit", default=80, type=int))
    logs = [a.to_dict() for a in AuditLog.query.order_by(AuditLog.id.desc()).limit(limit).all()]
    return jsonify({"audit_logs": logs})


@admin_bp.get("/batches")
@require_auth(permission="view_dashboard")
def list_batches():
    division = request.args.get("division")
    category_code = request.args.get("category_code")
    open_only = request.args.get("open_only") in ("1", "true", "yes")
    q = Batch.query
    if division in ("coconut", "copra"):
        q = q.filter_by(division=division)
    if category_code:
        q = q.filter_by(category_code=category_code)
    if open_only:
        q = q.filter(Batch.remaining_qty > 0)
    return jsonify({"batches": [b.to_dict() for b in q.order_by(Batch.id.desc()).limit(150).all()]})


@admin_bp.get("/batches/<batch_code>")
@require_auth(permission="view_dashboard")
def trace_batch(batch_code):
    batch = Batch.query.filter_by(batch_code=batch_code).first()
    if not batch:
        return jsonify({"error": "Batch not found"}), 404

    coco_txs = [t.to_dict() for t in CoconutTransaction.query.filter_by(batch_id=batch.id).order_by(CoconutTransaction.tx_date.asc(), CoconutTransaction.id.asc()).all()]
    copra_txs = [t.to_dict() for t in CopraTransaction.query.filter_by(batch_id=batch.id).order_by(CopraTransaction.tx_date.asc(), CopraTransaction.id.asc()).all()]
    all_txs = coco_txs + copra_txs
    purchases = [t for t in all_txs if t["tx_type"] == "purchase"]
    sales = [t for t in all_txs if t["tx_type"] == "sale"]

    movements = [
        m.to_dict()
        for m in StockMovement.query.filter_by(batch_id=batch.id).order_by(StockMovement.movement_date.asc(), StockMovement.id.asc()).all()
    ]
    quality_checks = [
        q.to_dict()
        for q in QualityAnalysis.query.filter_by(batch_id=batch.id).order_by(QualityAnalysis.id.desc()).all()
    ]

    coco_ids = [t["id"] for t in coco_txs]
    copra_ids = [t["id"] for t in copra_txs]
    trip_filters = [Trip.batch_id == batch.id]
    if coco_ids:
        trip_filters.append((Trip.linked_tx_type.in_(["coconut_purchase", "coconut_sale"])) & (Trip.linked_tx_id.in_(coco_ids)))
    if copra_ids:
        trip_filters.append((Trip.linked_tx_type.in_(["copra_purchase", "copra_sale"])) & (Trip.linked_tx_id.in_(copra_ids)))

    from sqlalchemy import or_
    trips = [t.to_dict() for t in Trip.query.filter(or_(*trip_filters)).order_by(Trip.trip_date.asc(), Trip.id.asc()).all()]

    # Build unified 4-stage traceability timeline: Purchase -> Inventory -> Transportation -> Sale
    timeline = []
    for p in purchases:
        qty_str = f"{p.get('quantity_pieces')} pieces" if p["division"] == "coconut" else f"{p.get('quantity_kg')} kg ({p.get('bag_count')} bags)"
        timeline.append({
            "stage": "purchase",
            "date": p["tx_date"],
            "title": f"Purchased via {p['invoice_number']}",
            "subtitle": f"Supplier: {p.get('party_name')} • Qty: {qty_str} • Total: INR {p['total_amount']:,.2f}",
            "ref_id": p["id"],
        })
    for m in movements:
        timeline.append({
            "stage": "inventory",
            "date": m["movement_date"],
            "title": f"Inventory {m['movement_type'].title()} ({m['quantity_delta']:+g} {m['unit']})",
            "subtitle": f"Category balance after: {m['balance_after']} {m['unit']} • {m.get('notes') or ''}",
            "ref_id": m["id"],
        })
    for qa in quality_checks:
        timeline.append({
            "stage": "inventory",
            "date": (qa["created_at"] or "")[:10],
            "title": f"Quality Inspection: {qa['visual_grade_estimate']}",
            "subtitle": f"Colour: {qa['dominant_color_label']} • Damage: {qa['damage_area_percent']}% • Moisture: {qa['moisture_meter_percent'] if qa['moisture_meter_percent'] is not None else 'N/A'}%",
            "ref_id": qa["id"],
        })
    for tr in trips:
        timeline.append({
            "stage": "transportation",
            "date": tr["trip_date"],
            "title": f"Trip {tr['trip_code']} ({tr['delivery_status']})",
            "subtitle": f"{tr['pickup_location']} → {tr['delivery_location']} • Vehicle: {tr['vehicle_reg']} • Driver: {tr['driver_name']} • Load: {tr['loading_weight_kg']} kg • Cost: INR {tr['total_trip_expense']:,.2f}",
            "ref_id": tr["id"],
        })
    for s in sales:
        qty_str = f"{s.get('quantity_pieces')} pieces" if s["division"] == "coconut" else f"{s.get('quantity_kg')} kg ({s.get('bag_count')} bags)"
        timeline.append({
            "stage": "sale",
            "date": s["tx_date"],
            "title": f"Sold via {s['invoice_number']}",
            "subtitle": f"Customer: {s.get('party_name')} • Qty: {qty_str} • Revenue: INR {s['total_amount']:,.2f}",
            "ref_id": s["id"],
        })

    timeline.sort(key=lambda item: (item["date"] or "", {"purchase": 0, "inventory": 1, "transportation": 2, "sale": 3}.get(item["stage"], 4)))

    return jsonify({
        "batch": batch.to_dict(),
        "purchases": purchases,
        "sales": sales,
        "stock_movements": movements,
        "trips": trips,
        "coconut_transactions": coco_txs,
        "copra_transactions": copra_txs,
        "quality_analyses": quality_checks,
        "timeline": timeline,
        "stage_summary": {
            "purchase_count": len(purchases),
            "inventory_events": len(movements) + len(quality_checks),
            "trip_count": len(trips),
            "sale_count": len(sales),
            "utilization_pct": round(((to_float(batch.initial_qty) - to_float(batch.remaining_qty)) / max(to_float(batch.initial_qty), 1.0)) * 100.0, 1),
        },
    })


@admin_bp.get("/batches/<batch_code>/qr.png")
@require_auth(permission="view_dashboard")
def batch_qr_png(batch_code):
    batch = Batch.query.filter_by(batch_code=batch_code).first()
    if not batch:
        return jsonify({"error": "Batch not found"}), 404
    qr_payload = json.dumps({
        "system": "CocoSmart",
        "batch_code": batch.batch_code,
        "division": batch.division,
        "category": batch.category_code,
        "initial_qty": to_float(batch.initial_qty),
        "unit": batch.unit,
        "moisture_pct": to_float(batch.moisture_meter_percent) if batch.moisture_meter_percent is not None else None,
        "grade": batch.quality_grade,
    })
    png_bytes = generate_qr_png_bytes(qr_payload)
    return Response(png_bytes, mimetype="image/png")


@admin_bp.get("/backup")
@require_auth(permission="backup_restore")
def export_backup():
    """Export full authorized business backup JSON."""
    payload = {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "system": "CocoSmart",
        "version": "1.0",
        "parties": [p.to_dict() for p in Party.query.order_by(Party.id.asc()).all()],
        "product_stocks": [s.to_dict() for s in ProductStock.query.order_by(ProductStock.id.asc()).all()],
        "batches": [b.to_dict() for b in Batch.query.order_by(Batch.id.asc()).all()],
        "coconut_transactions": [t.to_dict() for t in CoconutTransaction.query.order_by(CoconutTransaction.id.asc()).all()],
        "copra_transactions": [t.to_dict() for t in CopraTransaction.query.order_by(CopraTransaction.id.asc()).all()],
        "vehicles": [v.to_dict() for v in Vehicle.query.order_by(Vehicle.id.asc()).all()],
        "drivers": [d.to_dict() for d in Driver.query.order_by(Driver.id.asc()).all()],
        "trips": [t.to_dict() for t in Trip.query.order_by(Trip.id.asc()).all()],
        "payments": [p.to_dict() for p in Payment.query.order_by(Payment.id.asc()).all()],
        "expenses": [e.to_dict() for e in Expense.query.order_by(Expense.id.asc()).all()],
    }
    log_audit("export_backup", "system", "full_backup", {"party_count": len(payload["parties"])})
    db.session.commit()
    return Response(
        json.dumps(payload, indent=2),
        mimetype="application/json",
        headers={"Content-Disposition": 'attachment; filename="cocosmart_backup.json"'},
    )


@admin_bp.post("/restore")
@require_auth(permission="backup_restore")
def restore_backup():
    """Validate and restore stock thresholds / non-destructive party & vehicle records from backup JSON."""
    data = request.get_json(silent=True) or {}
    if data.get("system") != "CocoSmart":
        return jsonify({"error": "Invalid CocoSmart backup file"}), 400

    restored_counts = {"parties": 0, "vehicles": 0, "drivers": 0, "stocks_updated": 0}
    try:
        for stk in data.get("product_stocks", []):
            row = ProductStock.query.filter_by(category_code=stk.get("category_code")).first()
            if row:
                row.reorder_level = Decimal(f"{max(0.0, float(stk.get('reorder_level') or 0)):.3f}")
                row.default_selling_price = Decimal(f"{max(0.0, float(stk.get('default_selling_price') or 0)):.2f}")
                restored_counts["stocks_updated"] += 1

        for p in data.get("parties", []):
            if p.get("name") and not Party.query.filter_by(name=p["name"], phone=p.get("phone")).first():
                db.session.add(Party(
                    name=p["name"],
                    party_type=p.get("party_type", "customer"),
                    division_focus=p.get("division_focus", "both"),
                    phone=p.get("phone"),
                    email=p.get("email"),
                    city=p.get("city"),
                    state=p.get("state"),
                    receivable_balance=Decimal(f"{max(0.0, float(p.get('receivable_balance') or 0)):.2f}"),
                    payable_balance=Decimal(f"{max(0.0, float(p.get('payable_balance') or 0)):.2f}"),
                ))
                restored_counts["parties"] += 1

        for v in data.get("vehicles", []):
            reg = v.get("registration_number")
            if reg and not Vehicle.query.filter_by(registration_number=reg).first():
                db.session.add(Vehicle(
                    registration_number=reg,
                    vehicle_type=v.get("vehicle_type", "Truck"),
                    capacity_kg=Decimal(f"{max(100.0, float(v.get('capacity_kg') or 5000)):.2f}"),
                    fuel_type=v.get("fuel_type", "Diesel"),
                    status=v.get("status", "available"),
                ))
                restored_counts["vehicles"] += 1

        for d in data.get("drivers", []):
            lic = d.get("license_number")
            if lic and not Driver.query.filter_by(license_number=lic).first():
                db.session.add(Driver(
                    name=d.get("name", "Driver"),
                    phone=d.get("phone", ""),
                    license_number=lic,
                    status=d.get("status", "available"),
                ))
                restored_counts["drivers"] += 1

        log_audit("restore_backup", "system", "restore", restored_counts)
        db.session.commit()
        return jsonify({"message": "Backup merged safely", "restored": restored_counts})
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Restore failed: {str(e)}"}), 400
