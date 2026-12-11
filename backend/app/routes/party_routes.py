from decimal import Decimal
from flask import Blueprint, jsonify, request
from ..auth import require_auth
from ..extensions import db
from ..models import CoconutTransaction, CopraTransaction, Party, Payment, to_float
from ..utils.audit import log_audit

party_bp = Blueprint("parties", __name__, url_prefix="/api/parties")


@party_bp.get("")
@require_auth(permission="manage_parties")
def list_parties():
    party_type = request.args.get("party_type")
    division = request.args.get("division")
    q = request.args.get("q", "").strip().lower()

    query = Party.query.filter_by(is_active=True)
    if party_type in ("customer", "supplier"):
        query = query.filter(Party.party_type.in_([party_type, "both"]))
    if division in ("coconut", "copra"):
        query = query.filter(Party.division_focus.in_([division, "both"]))

    items = [p.to_dict() for p in query.order_by(Party.name.asc()).all()]
    if q:
        items = [
            p for p in items
            if q in (p["name"] or "").lower()
            or q in (p["phone"] or "").lower()
            or q in (p["city"] or "").lower()
        ]
    return jsonify({"parties": items})


@party_bp.post("")
@require_auth(permission="manage_parties")
def create_party():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    party_type = (data.get("party_type") or "customer").strip().lower()
    division_focus = (data.get("division_focus") or "both").strip().lower()
    if not name:
        return jsonify({"error": "Party name is required"}), 400
    if party_type not in ("customer", "supplier", "both"):
        return jsonify({"error": "Invalid party_type"}), 400
    if division_focus not in ("coconut", "copra", "both"):
        return jsonify({"error": "Invalid division_focus"}), 400

    open_rec = max(0.0, float(data.get("opening_receivable") or 0))
    open_pay = max(0.0, float(data.get("opening_payable") or 0))

    party = Party(
        name=name,
        party_type=party_type,
        division_focus=division_focus,
        phone=(data.get("phone") or "").strip(),
        email=(data.get("email") or "").strip(),
        gst_number=(data.get("gst_number") or "").strip(),
        address=(data.get("address") or "").strip(),
        city=(data.get("city") or "").strip(),
        state=(data.get("state") or "").strip(),
        opening_receivable=Decimal(f"{open_rec:.2f}"),
        opening_payable=Decimal(f"{open_pay:.2f}"),
        receivable_balance=Decimal(f"{open_rec:.2f}"),
        payable_balance=Decimal(f"{open_pay:.2f}"),
        credit_limit=Decimal(f"{max(0.0, float(data.get('credit_limit') or 0)):.2f}"),
    )
    db.session.add(party)
    db.session.flush()
    log_audit("create_party", "party", party.id, {"name": party.name, "party_type": party_type})
    db.session.commit()
    return jsonify({"party": party.to_dict()}), 201


@party_bp.put("/<int:party_id>")
@require_auth(permission="manage_parties")
def update_party(party_id):
    party = db.session.get(Party, party_id)
    if not party or not party.is_active:
        return jsonify({"error": "Party not found"}), 404
    data = request.get_json(silent=True) or {}
    for field in ("name", "phone", "email", "gst_number", "address", "city", "state"):
        if field in data:
            setattr(party, field, (data[field] or "").strip())
    if data.get("party_type") in ("customer", "supplier", "both"):
        party.party_type = data["party_type"]
    if data.get("division_focus") in ("coconut", "copra", "both"):
        party.division_focus = data["division_focus"]
    if "credit_limit" in data:
        party.credit_limit = Decimal(f"{max(0.0, float(data['credit_limit'] or 0)):.2f}")

    log_audit("update_party", "party", party.id, {"name": party.name})
    db.session.commit()
    return jsonify({"party": party.to_dict()})


@party_bp.get("/<int:party_id>/ledger")
@require_auth(permission="manage_parties")
def party_ledger(party_id):
    party = db.session.get(Party, party_id)
    if not party:
        return jsonify({"error": "Party not found"}), 404

    coco_txs = [t.to_dict() for t in CoconutTransaction.query.filter_by(party_id=party_id).order_by(CoconutTransaction.tx_date.desc()).all()]
    copra_txs = [t.to_dict() for t in CopraTransaction.query.filter_by(party_id=party_id).order_by(CopraTransaction.tx_date.desc()).all()]
    payments = [p.to_dict() for p in Payment.query.filter_by(party_id=party_id).order_by(Payment.payment_date.desc()).all()]
    return jsonify({
        "party": party.to_dict(),
        "coconut_transactions": coco_txs,
        "copra_transactions": copra_txs,
        "payments": payments,
    })
