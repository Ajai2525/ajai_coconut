"""
Feature 11: Offline-Ready Mobile Data Entry Synchronization.
Idempotent batch sync using `client_tx_uuid` so offline mobile entries never duplicate.
"""
from datetime import date, datetime, timedelta
from decimal import Decimal
import json
import uuid
from flask import Blueprint, g, jsonify, request

from ..auth import has_permission, require_auth
from ..extensions import db
from ..models import Batch, CoconutTransaction, CopraTransaction, Expense, OfflineSyncLog, Party, Payment, to_float
from ..services.inventory import allocate_batch_for_sale, apply_stock_purchase, apply_stock_sale, validate_category
from ..utils.audit import log_audit

sync_bp = Blueprint("sync", __name__, url_prefix="/api/sync")


def _parse_date(val) -> date:
    if not val:
        return date.today()
    return datetime.strptime(str(val)[:10], "%Y-%m-%d").date()


@sync_bp.get("/history")
@require_auth(permission="view_dashboard")
def sync_history():
    rows = [r.to_dict() for r in OfflineSyncLog.query.order_by(OfflineSyncLog.id.desc()).limit(50).all()]
    return jsonify({"sync_logs": rows})


@sync_bp.post("/batch")
@require_auth()
def sync_batch():
    data = request.get_json(silent=True) or {}
    items = data.get("items") or []
    if not isinstance(items, list) or len(items) == 0:
        return jsonify({"error": "items list is required"}), 400
    if len(items) > 100:
        return jsonify({"error": "Maximum 100 offline items per sync batch"}), 400

    results = []
    for item in items:
        client_uuid = str(item.get("client_tx_uuid") or "").strip()
        entity_type = str(item.get("entity_type") or "").strip().lower()
        payload = item.get("payload") or {}

        if not client_uuid or entity_type not in ("coconut_tx", "copra_tx", "expense"):
            results.append({"client_tx_uuid": client_uuid, "status": "failed", "error": "Invalid client_tx_uuid or entity_type"})
            continue

        # Idempotency check
        existing = OfflineSyncLog.query.filter_by(client_tx_uuid=client_uuid).first()
        if existing and existing.status == "synced":
            results.append({
                "client_tx_uuid": client_uuid,
                "status": "already_synced",
                "created_entity_id": existing.created_entity_id,
            })
            continue

        # Permission check per item
        perm_needed = {
            "coconut_tx": "manage_coconut",
            "copra_tx": "manage_copra",
            "expense": "manage_finance",
        }[entity_type]
        if not has_permission(g.current_user, perm_needed):
            results.append({"client_tx_uuid": client_uuid, "status": "failed", "error": f"Permission '{perm_needed}' denied"})
            continue

        try:
            created_id = None
            if entity_type == "expense":
                div = (payload.get("division") or "general").strip().lower()
                amt = float(payload.get("amount") or 0)
                desc = (payload.get("description") or "").strip()
                if div not in ("coconut", "copra", "transport", "general") or amt <= 0 or not desc:
                    raise ValueError("Invalid expense payload")
                exp = Expense(
                    expense_date=_parse_date(payload.get("expense_date")),
                    division=div,
                    category=(payload.get("category") or "misc").strip().lower(),
                    description=desc,
                    amount=Decimal(f"{amt:.2f}"),
                    payment_mode=(payload.get("payment_mode") or "cash").strip(),
                    created_by=g.current_user.id,
                )
                db.session.add(exp)
                db.session.flush()
                created_id = exp.id

            elif entity_type == "coconut_tx":
                tx_type = (payload.get("tx_type") or "").strip().lower()
                cat = (payload.get("category_code") or "").strip().lower()
                validate_category(cat, "coconut")
                qty = int(payload.get("quantity_pieces") or 0)
                price = float(payload.get("unit_price") or 0)
                party = Party.query.filter_by(id=payload.get("party_id"), is_active=True).with_for_update().first()
                if not party or tx_type not in ("purchase", "sale") or qty <= 0 or price < 0:
                    raise ValueError("Invalid coconut transaction payload")
                tx_date = _parse_date(payload.get("tx_date"))
                total = round(qty * price, 2)
                paid = min(total, max(0.0, float(payload.get("paid_amount") or 0)))
                status = "paid" if paid >= total and total > 0 else ("partial" if paid > 0 else "unpaid")
                inv_num = f"OFF-CC-{tx_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
                batch_id = payload.get("batch_id")
                if tx_type == "purchase":
                    b = Batch(
                        batch_code=f"BAT-CC-{tx_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}",
                        division="coconut", category_code=cat, supplier_id=party.id,
                        initial_qty=Decimal(qty), remaining_qty=Decimal(qty), unit="pieces", quality_grade="A",
                    )
                    db.session.add(b)
                    db.session.flush()
                    batch_id = b.id
                tx = CoconutTransaction(
                    invoice_number=inv_num, tx_type=tx_type, category_code=cat, tx_date=tx_date,
                    party_id=party.id, batch_id=batch_id, quantity_pieces=qty,
                    unit_price=Decimal(f"{price:.2f}"), subtotal=Decimal(f"{total:.2f}"),
                    total_amount=Decimal(f"{total:.2f}"), paid_amount=Decimal(f"{paid:.2f}"),
                    payment_status=status,
                    due_date=tx_date + timedelta(days=int(party.credit_days or 15)),
                    notes=f"[Offline Sync] {payload.get('notes') or ''}".strip(),
                    created_by=g.current_user.id,
                )
                db.session.add(tx)
                db.session.flush()
                if tx_type == "purchase":
                    apply_stock_purchase(cat, qty, price, movement_date=tx_date, reference_type="coconut_purchase", reference_id=tx.id, batch_id=batch_id, user_id=g.current_user.id)
                    party.payable_balance = Decimal(f"{to_float(party.payable_balance) + (total - paid):.2f}")
                else:
                    alloc_bid = allocate_batch_for_sale(cat, qty, batch_id=batch_id)
                    if alloc_bid:
                        tx.batch_id = alloc_bid
                    _, cogs = apply_stock_sale(cat, qty, movement_date=tx_date, reference_type="coconut_sale", reference_id=tx.id, batch_id=tx.batch_id, user_id=g.current_user.id)
                    tx.cogs_amount = Decimal(f"{cogs:.2f}")
                    party.receivable_balance = Decimal(f"{to_float(party.receivable_balance) + (total - paid):.2f}")
                created_id = tx.id

            elif entity_type == "copra_tx":
                tx_type = (payload.get("tx_type") or "").strip().lower()
                cat = (payload.get("category_code") or "").strip().lower()
                validate_category(cat, "copra")
                qty_kg = float(payload.get("quantity_kg") or 0)
                price_kg = float(payload.get("price_per_kg") or 0)
                party = Party.query.filter_by(id=payload.get("party_id"), is_active=True).with_for_update().first()
                if not party or tx_type not in ("purchase", "sale") or qty_kg <= 0 or price_kg < 0:
                    raise ValueError("Invalid copra transaction payload")
                tx_date = _parse_date(payload.get("tx_date"))
                bags = int(payload.get("bag_count") or max(1, round(qty_kg / 50.0)))
                total = round(qty_kg * price_kg, 2)
                paid = min(total, max(0.0, float(payload.get("paid_amount") or 0)))
                status = "paid" if paid >= total and total > 0 else ("partial" if paid > 0 else "unpaid")
                inv_num = f"OFF-CP-{tx_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
                batch_id = payload.get("batch_id")
                if tx_type == "purchase":
                    b = Batch(
                        batch_code=f"BAT-CP-{tx_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}",
                        division="copra", category_code=cat, supplier_id=party.id,
                        initial_qty=Decimal(f"{qty_kg:.3f}"), remaining_qty=Decimal(f"{qty_kg:.3f}"),
                        unit="kg", bag_count=bags, quality_grade="A",
                    )
                    db.session.add(b)
                    db.session.flush()
                    batch_id = b.id
                tx = CopraTransaction(
                    invoice_number=inv_num, tx_type=tx_type, category_code=cat, tx_date=tx_date,
                    party_id=party.id, batch_id=batch_id, quantity_kg=Decimal(f"{qty_kg:.3f}"),
                    bag_count=bags, bag_weight_kg=Decimal("50.00"), price_per_kg=Decimal(f"{price_kg:.2f}"),
                    subtotal=Decimal(f"{total:.2f}"), total_amount=Decimal(f"{total:.2f}"),
                    paid_amount=Decimal(f"{paid:.2f}"), payment_status=status,
                    due_date=tx_date + timedelta(days=int(party.credit_days or 15)),
                    notes=f"[Offline Sync] {payload.get('notes') or ''}".strip(),
                    created_by=g.current_user.id,
                )
                db.session.add(tx)
                db.session.flush()
                if tx_type == "purchase":
                    apply_stock_purchase(cat, qty_kg, price_kg, bags_delta=bags, movement_date=tx_date, reference_type="copra_purchase", reference_id=tx.id, batch_id=batch_id, user_id=g.current_user.id)
                    party.payable_balance = Decimal(f"{to_float(party.payable_balance) + (total - paid):.2f}")
                else:
                    alloc_bid = allocate_batch_for_sale(cat, qty_kg, batch_id=batch_id)
                    if alloc_bid:
                        tx.batch_id = alloc_bid
                    _, cogs = apply_stock_sale(cat, qty_kg, bags_delta=bags, movement_date=tx_date, reference_type="copra_sale", reference_id=tx.id, batch_id=tx.batch_id, user_id=g.current_user.id)
                    tx.cogs_amount = Decimal(f"{cogs:.2f}")
                    party.receivable_balance = Decimal(f"{to_float(party.receivable_balance) + (total - paid):.2f}")
                created_id = tx.id

            log_row = OfflineSyncLog(
                client_tx_uuid=client_uuid,
                entity_type=entity_type,
                payload_json=json.dumps(payload, default=str),
                status="synced",
                created_entity_id=created_id,
                synced_by=g.current_user.id,
            )
            db.session.add(log_row)
            log_audit("offline_sync_item", entity_type, created_id, {"client_tx_uuid": client_uuid})
            db.session.commit()
            results.append({"client_tx_uuid": client_uuid, "status": "synced", "created_entity_id": created_id})
        except Exception as e:
            db.session.rollback()
            results.append({"client_tx_uuid": client_uuid, "status": "failed", "error": str(e)})

    return jsonify({
        "synced_count": sum(1 for r in results if r["status"] in ("synced", "already_synced")),
        "failed_count": sum(1 for r in results if r["status"] == "failed"),
        "results": results,
    })
