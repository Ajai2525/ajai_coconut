from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import uuid
from flask import Blueprint, Response, g, jsonify, request
from ..auth import require_auth
from ..extensions import db
from ..models import (
    Batch,
    COPRA_CATEGORIES,
    CopraTransaction,
    Party,
    Payment,
    ProductStock,
    StockMovement,
    to_float,
)
from ..services.accounting import compute_profit_and_loss
from ..services.inventory import allocate_batch_for_sale, apply_stock_purchase, apply_stock_sale, validate_category
from ..utils.audit import log_audit
from ..utils.exporters import generate_csv_bytes, generate_invoice_pdf
from ..utils.units import smart_weight_calculate

copra_bp = Blueprint("copra", __name__, url_prefix="/api/copra")


def _parse_date(val) -> date:
    if not val:
        return date.today()
    if isinstance(val, date):
        return val
    return datetime.strptime(str(val)[:10], "%Y-%m-%d").date()


@copra_bp.get("/summary")
@require_auth(permission="view_dashboard")
def copra_summary():
    stocks = [s.to_dict() for s in ProductStock.query.filter_by(division="copra").order_by(ProductStock.id.asc()).all()]
    pnl = compute_profit_and_loss()
    recent_txs = [
        t.to_dict()
        for t in CopraTransaction.query.order_by(CopraTransaction.tx_date.desc(), CopraTransaction.id.desc()).limit(10).all()
    ]
    recent_batches = [
        b.to_dict()
        for b in Batch.query.filter_by(division="copra").order_by(Batch.id.desc()).limit(12).all()
    ]
    return jsonify({
        "categories": [{"code": k, "name": v} for k, v in COPRA_CATEGORIES.items()],
        "stocks": stocks,
        "financials": pnl["copra"],
        "category_breakdown": [c for c in pnl["categories"] if c["division"] == "copra"],
        "recent_transactions": recent_txs,
        "recent_batches": recent_batches,
    })


@copra_bp.post("/weight-calculator")
@require_auth(permission="view_dashboard")
def weight_calculator():
    data = request.get_json(silent=True) or {}
    try:
        res = smart_weight_calculate(
            value=float(data.get("value") or 0),
            unit=data.get("unit") or "kg",
            bag_weight_kg=float(data.get("bag_weight_kg") or 50.0),
            moisture_percent=float(data["moisture_percent"]) if data.get("moisture_percent") not in (None, "") else None,
            target_moisture_percent=float(data.get("target_moisture_percent") or 6.0),
            bag_count=int(data["bag_count"]) if data.get("bag_count") not in (None, "") else None,
            tare_per_bag_kg=float(data.get("tare_per_bag_kg") or 0.0),
            coconut_count=int(data["coconut_count"]) if data.get("coconut_count") not in (None, "") else None,
            avg_copra_grams_per_nut=float(data.get("avg_copra_grams_per_nut") or 155.0),
        )
        return jsonify(res)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@copra_bp.get("/transactions")
@require_auth(permission="view_dashboard")
def list_transactions():
    tx_type = request.args.get("tx_type")
    category = request.args.get("category_code")
    q = CopraTransaction.query
    if tx_type in ("purchase", "sale"):
        q = q.filter_by(tx_type=tx_type)
    if category in COPRA_CATEGORIES:
        q = q.filter_by(category_code=category)
    rows = [t.to_dict() for t in q.order_by(CopraTransaction.tx_date.desc(), CopraTransaction.id.desc()).all()]
    return jsonify({"transactions": rows})


@copra_bp.post("/transactions")
@require_auth(permission="manage_copra")
def create_transaction():
    data = request.get_json(silent=True) or {}
    tx_type = (data.get("tx_type") or "").strip().lower()
    category_code = (data.get("category_code") or "").strip().lower()
    party_id = data.get("party_id")

    if tx_type not in ("purchase", "sale"):
        return jsonify({"error": "tx_type must be 'purchase' or 'sale'"}), 400
    try:
        validate_category(category_code, "copra")
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    try:
        bag_weight_kg = max(1.0, float(data.get("bag_weight_kg") or 50.0))
        input_unit = (data.get("input_unit") or "kg").strip().lower()
        bag_count = int(data.get("bag_count") or 0)

        if data.get("quantity_kg") not in (None, ""):
            qty_kg = float(data["quantity_kg"])
        elif input_unit == "tonnes" and data.get("quantity_value"):
            qty_kg = float(data["quantity_value"]) * 1000.0
        elif input_unit == "bags" and data.get("quantity_value"):
            bag_count = int(float(data["quantity_value"]))
            qty_kg = bag_count * bag_weight_kg
        else:
            qty_kg = float(data.get("quantity_value") or 0)

        if bag_count == 0 and qty_kg > 0:
            bag_count = max(1, round(qty_kg / bag_weight_kg))

        price_per_kg = float(data.get("price_per_kg") or 0)
        tax_amount = max(0.0, float(data.get("tax_amount") or 0))
        discount_amount = max(0.0, float(data.get("discount_amount") or 0))
        paid_amount = max(0.0, float(data.get("paid_amount") or 0))
        moisture_pct = (
            float(data["moisture_meter_percent"])
            if data.get("moisture_meter_percent") not in (None, "")
            else None
        )
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid numeric values for quantity, bags, price, or moisture"}), 400

    if qty_kg <= 0 or price_per_kg < 0:
        return jsonify({"error": "Quantity (kg) must be positive and price per kg cannot be negative"}), 400
    if moisture_pct is not None and not (0.0 <= moisture_pct <= 95.0):
        return jsonify({"error": "Moisture meter reading must be between 0% and 95%"}), 400

    tx_date = _parse_date(data.get("tx_date"))
    subtotal = round(qty_kg * price_per_kg, 2)
    total_amount = round(max(0.0, subtotal + tax_amount - discount_amount), 2)
    if paid_amount > total_amount:
        return jsonify({"error": "Paid amount cannot exceed invoice total"}), 400

    payment_status = "paid" if paid_amount >= total_amount and total_amount > 0 else ("partial" if paid_amount > 0 else "unpaid")

    try:
        party = db.session.query(Party).filter_by(id=party_id, is_active=True).with_for_update().first()
        if not party:
            return jsonify({"error": "Customer/Supplier party not found"}), 404

        inv_prefix = "CP-PUR" if tx_type == "purchase" else "CP-SAL"
        inv_num = (data.get("invoice_number") or "").strip() or f"{inv_prefix}-{tx_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

        batch_id = data.get("batch_id")
        if tx_type == "purchase":
            batch_code = f"BAT-CP-{tx_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}"
            batch = Batch(
                batch_code=batch_code,
                division="copra",
                category_code=category_code,
                supplier_id=party.id,
                initial_qty=Decimal(f"{qty_kg:.3f}"),
                remaining_qty=Decimal(f"{qty_kg:.3f}"),
                unit="kg",
                bag_count=bag_count,
                moisture_meter_percent=Decimal(f"{moisture_pct:.2f}") if moisture_pct is not None else None,
                moisture_device=(data.get("moisture_device") or "Digital Moisture Meter").strip() if moisture_pct is not None else None,
                moisture_measured_at=datetime.now(timezone.utc) if moisture_pct is not None else None,
                quality_grade=(data.get("quality_grade") or "A"),
                notes=data.get("notes"),
            )
            db.session.add(batch)
            db.session.flush()
            batch_id = batch.id

        tx = CopraTransaction(
            invoice_number=inv_num,
            tx_type=tx_type,
            category_code=category_code,
            tx_date=tx_date,
            party_id=party.id,
            batch_id=batch_id,
            quantity_kg=Decimal(f"{qty_kg:.3f}"),
            bag_count=bag_count,
            bag_weight_kg=Decimal(f"{bag_weight_kg:.2f}"),
            price_per_kg=Decimal(f"{price_per_kg:.2f}"),
            moisture_meter_percent=Decimal(f"{moisture_pct:.2f}") if moisture_pct is not None else None,
            quality_grade=(data.get("quality_grade") or "").strip() or None,
            subtotal=Decimal(f"{subtotal:.2f}"),
            tax_amount=Decimal(f"{tax_amount:.2f}"),
            discount_amount=Decimal(f"{discount_amount:.2f}"),
            total_amount=Decimal(f"{total_amount:.2f}"),
            paid_amount=Decimal(f"{paid_amount:.2f}"),
            payment_status=payment_status,
            due_date=_parse_date(data.get("due_date")) if data.get("due_date") else (tx_date + timedelta(days=int(party.credit_days or 15))),
            notes=(data.get("notes") or "").strip(),
            created_by=g.current_user.id,
        )
        db.session.add(tx)
        db.session.flush()

        pending = round(total_amount - paid_amount, 2)
        if tx_type == "purchase":
            apply_stock_purchase(
                category_code=category_code,
                qty=qty_kg,
                unit_cost=price_per_kg,
                bags_delta=bag_count,
                movement_date=tx_date,
                reference_type="copra_purchase",
                reference_id=tx.id,
                batch_id=batch_id,
                notes=f"Purchase {inv_num}",
                user_id=g.current_user.id,
            )
            party.payable_balance = Decimal(f"{to_float(party.payable_balance) + pending:.2f}")
            if paid_amount > 0:
                db.session.add(Payment(
                    payment_number=f"PAY-{uuid.uuid4().hex[:8].upper()}",
                    payment_date=tx_date,
                    direction="paid_to_supplier",
                    party_id=party.id,
                    division="copra",
                    linked_tx_type="copra",
                    linked_tx_id=tx.id,
                    amount=Decimal(f"{paid_amount:.2f}"),
                    payment_mode=data.get("payment_mode") or "bank_transfer",
                    notes=f"Initial payment for {inv_num}",
                    created_by=g.current_user.id,
                ))
        else:
            allocated_batch_id = allocate_batch_for_sale(category_code, qty_kg, batch_id=batch_id)
            if allocated_batch_id and not tx.batch_id:
                tx.batch_id = allocated_batch_id
            _, cogs = apply_stock_sale(
                category_code=category_code,
                qty=qty_kg,
                bags_delta=bag_count,
                movement_date=tx_date,
                reference_type="copra_sale",
                reference_id=tx.id,
                batch_id=tx.batch_id,
                notes=f"Sale {inv_num}",
                user_id=g.current_user.id,
            )
            tx.cogs_amount = Decimal(f"{cogs:.2f}")
            party.receivable_balance = Decimal(f"{to_float(party.receivable_balance) + pending:.2f}")
            if paid_amount > 0:
                db.session.add(Payment(
                    payment_number=f"REC-{uuid.uuid4().hex[:8].upper()}",
                    payment_date=tx_date,
                    direction="received_from_customer",
                    party_id=party.id,
                    division="copra",
                    linked_tx_type="copra",
                    linked_tx_id=tx.id,
                    amount=Decimal(f"{paid_amount:.2f}"),
                    payment_mode=data.get("payment_mode") or "bank_transfer",
                    notes=f"Initial receipt for {inv_num}",
                    created_by=g.current_user.id,
                ))

        log_audit(f"copra_{tx_type}", "copra_transaction", tx.id, {
            "invoice_number": inv_num,
            "category_code": category_code,
            "quantity_kg": qty_kg,
            "moisture_meter_percent": moisture_pct,
            "total_amount": total_amount,
        })
        db.session.commit()
        return jsonify({"transaction": tx.to_dict()}), 201
    except ValueError as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Transaction failed: {str(e)}"}), 500


@copra_bp.patch("/batches/<int:batch_id>/moisture")
@require_auth(permission="manage_copra")
def update_batch_moisture(batch_id):
    """Store actual moisture-meter reading on a copra batch separately from CV image analysis."""
    batch = db.session.get(Batch, batch_id)
    if not batch:
        return jsonify({"error": "Batch not found"}), 404
    data = request.get_json(silent=True) or {}
    try:
        m = float(data.get("moisture_meter_percent"))
        if not (0.0 <= m <= 95.0):
            raise ValueError("Moisture must be between 0 and 95%")
    except (TypeError, ValueError) as e:
        return jsonify({"error": str(e)}), 400

    batch.moisture_meter_percent = Decimal(f"{m:.2f}")
    batch.moisture_device = (data.get("moisture_device") or "Digital Moisture Meter").strip()
    batch.moisture_measured_at = datetime.now(timezone.utc)
    if data.get("quality_grade"):
        batch.quality_grade = data["quality_grade"].strip()
    log_audit("update_moisture_reading", "batch", batch.id, {"moisture_meter_percent": m, "device": batch.moisture_device})
    db.session.commit()
    return jsonify({"batch": batch.to_dict()})


@copra_bp.get("/transactions/<int:tx_id>/invoice.pdf")
@require_auth(permission="view_dashboard")
def invoice_pdf(tx_id):
    tx = db.session.get(CopraTransaction, tx_id)
    if not tx:
        return jsonify({"error": "Transaction not found"}), 404
    pdf_bytes = generate_invoice_pdf(tx.to_dict())
    return Response(
        pdf_bytes,
        mimetype="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{tx.invoice_number}.pdf"'},
    )


@copra_bp.get("/export.csv")
@require_auth(permission="view_dashboard")
def export_csv():
    rows = CopraTransaction.query.order_by(CopraTransaction.tx_date.desc()).all()
    data = [
        [
            r.invoice_number, r.tx_date.isoformat(), r.tx_type, r.category_code,
            r.party.name if r.party else "", to_float(r.quantity_kg), round(to_float(r.quantity_kg) / 1000, 4),
            r.bag_count, to_float(r.price_per_kg),
            to_float(r.moisture_meter_percent) if r.moisture_meter_percent is not None else "",
            to_float(r.total_amount), to_float(r.paid_amount), r.payment_status,
        ]
        for r in rows
    ]
    csv_bytes = generate_csv_bytes(
        ["Invoice", "Date", "Type", "Category", "Party", "Kg", "Tonnes", "Bags", "Price/Kg", "Moisture %", "Total", "Paid", "Status"],
        data,
    )
    return Response(
        csv_bytes,
        mimetype="text/csv",
        headers={"Content-Disposition": 'attachment; filename="copra_transactions.csv"'},
    )
