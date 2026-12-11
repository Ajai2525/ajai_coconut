from datetime import date, datetime, timedelta
from decimal import Decimal
import uuid
from flask import Blueprint, Response, g, jsonify, request
from ..auth import require_auth
from ..extensions import db
from ..models import (
    Batch,
    COCONUT_CATEGORIES,
    CoconutTransaction,
    Expense,
    Party,
    Payment,
    ProductStock,
    StockMovement,
    Trip,
    to_float,
)
from ..services.accounting import compute_profit_and_loss
from ..services.inventory import allocate_batch_for_sale, apply_stock_purchase, apply_stock_sale, validate_category
from ..utils.audit import log_audit
from ..utils.exporters import generate_csv_bytes, generate_invoice_pdf

coconut_bp = Blueprint("coconut", __name__, url_prefix="/api/coconut")


def _parse_date(val) -> date:
    if not val:
        return date.today()
    if isinstance(val, date):
        return val
    return datetime.strptime(str(val)[:10], "%Y-%m-%d").date()


@coconut_bp.get("/summary")
@require_auth(permission="view_dashboard")
def coconut_summary():
    stocks = [s.to_dict() for s in ProductStock.query.filter_by(division="coconut").order_by(ProductStock.id.asc()).all()]
    pnl = compute_profit_and_loss()
    recent_txs = [
        t.to_dict()
        for t in CoconutTransaction.query.order_by(CoconutTransaction.tx_date.desc(), CoconutTransaction.id.desc()).limit(10).all()
    ]
    recent_movements = [
        m.to_dict()
        for m in StockMovement.query.filter_by(division="coconut").order_by(StockMovement.id.desc()).limit(15).all()
    ]
    return jsonify({
        "categories": [{"code": k, "name": v} for k, v in COCONUT_CATEGORIES.items()],
        "stocks": stocks,
        "financials": pnl["coconut"],
        "category_breakdown": [c for c in pnl["categories"] if c["division"] == "coconut"],
        "recent_transactions": recent_txs,
        "recent_movements": recent_movements,
    })


@coconut_bp.get("/transactions")
@require_auth(permission="view_dashboard")
def list_transactions():
    tx_type = request.args.get("tx_type")
    category = request.args.get("category_code")
    q = CoconutTransaction.query
    if tx_type in ("purchase", "sale"):
        q = q.filter_by(tx_type=tx_type)
    if category in COCONUT_CATEGORIES:
        q = q.filter_by(category_code=category)
    rows = [t.to_dict() for t in q.order_by(CoconutTransaction.tx_date.desc(), CoconutTransaction.id.desc()).all()]
    return jsonify({"transactions": rows})


@coconut_bp.post("/transactions")
@require_auth(permission="manage_coconut")
def create_transaction():
    data = request.get_json(silent=True) or {}
    tx_type = (data.get("tx_type") or "").strip().lower()
    category_code = (data.get("category_code") or "").strip().lower()
    party_id = data.get("party_id")
    qty = data.get("quantity_pieces")
    unit_price = data.get("unit_price")

    if tx_type not in ("purchase", "sale"):
        return jsonify({"error": "tx_type must be 'purchase' or 'sale'"}), 400
    try:
        validate_category(category_code, "coconut")
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    try:
        qty = int(qty)
        unit_price = float(unit_price)
        tax_amount = max(0.0, float(data.get("tax_amount") or 0))
        discount_amount = max(0.0, float(data.get("discount_amount") or 0))
        paid_amount = max(0.0, float(data.get("paid_amount") or 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid numeric quantity, price, or payment values"}), 400

    if qty <= 0 or unit_price < 0:
        return jsonify({"error": "Quantity must be positive and unit price cannot be negative"}), 400

    tx_date = _parse_date(data.get("tx_date"))
    subtotal = round(qty * unit_price, 2)
    total_amount = round(max(0.0, subtotal + tax_amount - discount_amount), 2)
    if paid_amount > total_amount:
        return jsonify({"error": "Paid amount cannot exceed invoice total"}), 400

    payment_status = "paid" if paid_amount >= total_amount and total_amount > 0 else ("partial" if paid_amount > 0 else "unpaid")

    try:
        party = db.session.query(Party).filter_by(id=party_id, is_active=True).with_for_update().first()
        if not party:
            return jsonify({"error": "Customer/Supplier party not found"}), 404

        inv_prefix = "CC-PUR" if tx_type == "purchase" else "CC-SAL"
        inv_num = (data.get("invoice_number") or "").strip() or f"{inv_prefix}-{tx_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

        batch_id = data.get("batch_id")
        if tx_type == "purchase":
            batch_code = f"BAT-CC-{tx_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}"
            batch = Batch(
                batch_code=batch_code,
                division="coconut",
                category_code=category_code,
                supplier_id=party.id,
                initial_qty=Decimal(qty),
                remaining_qty=Decimal(qty),
                unit="pieces",
                quality_grade=(data.get("quality_grade") or "A"),
                notes=data.get("notes"),
            )
            db.session.add(batch)
            db.session.flush()
            batch_id = batch.id

        tx = CoconutTransaction(
            invoice_number=inv_num,
            tx_type=tx_type,
            category_code=category_code,
            tx_date=tx_date,
            party_id=party.id,
            batch_id=batch_id,
            quantity_pieces=qty,
            unit_price=Decimal(f"{unit_price:.2f}"),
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
                qty=qty,
                unit_cost=unit_price,
                movement_date=tx_date,
                reference_type="coconut_purchase",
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
                    division="coconut",
                    linked_tx_type="coconut",
                    linked_tx_id=tx.id,
                    amount=Decimal(f"{paid_amount:.2f}"),
                    payment_mode=data.get("payment_mode") or "bank_transfer",
                    notes=f"Initial payment for {inv_num}",
                    created_by=g.current_user.id,
                ))
        else:
            allocated_batch_id = allocate_batch_for_sale(category_code, qty, batch_id=batch_id)
            if allocated_batch_id and not tx.batch_id:
                tx.batch_id = allocated_batch_id
            _, cogs = apply_stock_sale(
                category_code=category_code,
                qty=qty,
                movement_date=tx_date,
                reference_type="coconut_sale",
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
                    division="coconut",
                    linked_tx_type="coconut",
                    linked_tx_id=tx.id,
                    amount=Decimal(f"{paid_amount:.2f}"),
                    payment_mode=data.get("payment_mode") or "bank_transfer",
                    notes=f"Initial receipt for {inv_num}",
                    created_by=g.current_user.id,
                ))

        log_audit(f"coconut_{tx_type}", "coconut_transaction", tx.id, {
            "invoice_number": inv_num,
            "category_code": category_code,
            "qty": qty,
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


@coconut_bp.get("/transactions/<int:tx_id>/invoice.pdf")
@require_auth(permission="view_dashboard")
def invoice_pdf(tx_id):
    tx = db.session.get(CoconutTransaction, tx_id)
    if not tx:
        return jsonify({"error": "Transaction not found"}), 404
    pdf_bytes = generate_invoice_pdf(tx.to_dict())
    return Response(
        pdf_bytes,
        mimetype="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{tx.invoice_number}.pdf"'},
    )


@coconut_bp.get("/export.csv")
@require_auth(permission="view_dashboard")
def export_csv():
    rows = CoconutTransaction.query.order_by(CoconutTransaction.tx_date.desc()).all()
    data = [
        [
            r.invoice_number, r.tx_date.isoformat(), r.tx_type, r.category_code,
            r.party.name if r.party else "", r.quantity_pieces, to_float(r.unit_price),
            to_float(r.total_amount), to_float(r.paid_amount), r.payment_status,
        ]
        for r in rows
    ]
    csv_bytes = generate_csv_bytes(
        ["Invoice", "Date", "Type", "Category", "Party", "Pieces", "Unit Price", "Total", "Paid", "Status"],
        data,
    )
    return Response(
        csv_bytes,
        mimetype="text/csv",
        headers={"Content-Disposition": 'attachment; filename="coconut_transactions.csv"'},
    )
