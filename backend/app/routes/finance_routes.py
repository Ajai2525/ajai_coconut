from datetime import date, datetime
from decimal import Decimal
import uuid
from flask import Blueprint, Response, g, jsonify, request
from ..auth import require_auth
from ..extensions import db
from ..models import (
    CoconutTransaction,
    CopraTransaction,
    Expense,
    Party,
    Payment,
    PaymentReminderLog,
    ProductStock,
    Trip,
    to_float,
)
from ..services.accounting import compute_monthly_performance, compute_profit_and_loss, get_pending_balances_summary
from ..services.payment_analytics import analyze_customer_payments
from ..services.simulator import simulate_what_if_profit
from ..utils.audit import log_audit
from ..utils.exporters import generate_excel_report, generate_pnl_pdf

finance_bp = Blueprint("finance", __name__, url_prefix="/api/finance")


def _parse_date(val) -> date | None:
    if not val:
        return None
    return datetime.strptime(str(val)[:10], "%Y-%m-%d").date()


@finance_bp.get("/pnl")
@require_auth(permission="view_finance")
def get_pnl():
    start_dt = _parse_date(request.args.get("start_date"))
    end_dt = _parse_date(request.args.get("end_date"))
    pnl = compute_profit_and_loss(start_date=start_dt, end_date=end_dt)
    pnl["monthly_performance"] = compute_monthly_performance(months=6)
    pnl["balances"] = get_pending_balances_summary()
    return jsonify(pnl)


@finance_bp.get("/payments")
@require_auth(permission="view_finance")
def list_payments():
    direction = request.args.get("direction")
    q = Payment.query
    if direction in ("received_from_customer", "paid_to_supplier"):
        q = q.filter_by(direction=direction)
    rows = [p.to_dict() for p in q.order_by(Payment.payment_date.desc(), Payment.id.desc()).all()]
    return jsonify({"payments": rows, "balances": get_pending_balances_summary()})


@finance_bp.post("/payments")
@require_auth(permission="manage_finance")
def create_payment():
    data = request.get_json(silent=True) or {}
    direction = (data.get("direction") or "").strip().lower()
    party_id = data.get("party_id")
    if direction not in ("received_from_customer", "paid_to_supplier"):
        return jsonify({"error": "Invalid payment direction"}), 400
    try:
        amount = float(data.get("amount") or 0)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid amount"}), 400
    if amount <= 0:
        return jsonify({"error": "Payment amount must be positive"}), 400

    p_date = _parse_date(data.get("payment_date")) or date.today()
    linked_type = data.get("linked_tx_type")
    linked_id = data.get("linked_tx_id")

    try:
        party = db.session.query(Party).filter_by(id=party_id, is_active=True).with_for_update().first()
        if not party:
            return jsonify({"error": "Party not found"}), 404

        if direction == "received_from_customer":
            party.receivable_balance = Decimal(f"{max(0.0, to_float(party.receivable_balance) - amount):.2f}")
        else:
            party.payable_balance = Decimal(f"{max(0.0, to_float(party.payable_balance) - amount):.2f}")

        if linked_type in ("coconut", "copra") and linked_id:
            model = CoconutTransaction if linked_type == "coconut" else CopraTransaction
            tx = db.session.query(model).filter_by(id=int(linked_id)).with_for_update().first()
            if tx:
                new_paid = min(to_float(tx.total_amount), to_float(tx.paid_amount) + amount)
                tx.paid_amount = Decimal(f"{new_paid:.2f}")
                tx.payment_status = "paid" if new_paid >= to_float(tx.total_amount) else "partial"

        prefix = "REC" if direction == "received_from_customer" else "PAY"
        payment = Payment(
            payment_number=f"{prefix}-{p_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}",
            payment_date=p_date,
            direction=direction,
            party_id=party.id,
            division=(data.get("division") or "general").strip().lower(),
            linked_tx_type=linked_type if linked_type in ("coconut", "copra") else None,
            linked_tx_id=int(linked_id) if linked_id else None,
            amount=Decimal(f"{amount:.2f}"),
            payment_mode=(data.get("payment_mode") or "bank_transfer").strip(),
            reference_no=(data.get("reference_no") or "").strip(),
            notes=(data.get("notes") or "").strip(),
            created_by=g.current_user.id,
        )
        db.session.add(payment)
        db.session.flush()
        log_audit("create_payment", "payment", payment.id, {
            "direction": direction,
            "party_id": party.id,
            "amount": amount,
        })
        db.session.commit()
        return jsonify({"payment": payment.to_dict()}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Payment failed: {str(e)}"}), 500


@finance_bp.get("/expenses")
@require_auth(permission="view_finance")
def list_expenses():
    division = request.args.get("division")
    q = Expense.query
    if division in ("coconut", "copra", "transport", "general"):
        q = q.filter_by(division=division)
    rows = [e.to_dict() for e in q.order_by(Expense.expense_date.desc(), Expense.id.desc()).all()]
    return jsonify({"expenses": rows})


@finance_bp.post("/expenses")
@require_auth(permission="manage_finance")
def create_expense():
    data = request.get_json(silent=True) or {}
    division = (data.get("division") or "general").strip().lower()
    category = (data.get("category") or "misc").strip().lower()
    desc = (data.get("description") or "").strip()
    if division not in ("coconut", "copra", "transport", "general"):
        return jsonify({"error": "Invalid division"}), 400
    if not desc:
        return jsonify({"error": "Description is required"}), 400
    try:
        amount = float(data.get("amount") or 0)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid expense amount"}), 400
    if amount <= 0:
        return jsonify({"error": "Expense amount must be positive"}), 400

    exp = Expense(
        expense_date=_parse_date(data.get("expense_date")) or date.today(),
        division=division,
        category=category,
        description=desc,
        amount=Decimal(f"{amount:.2f}"),
        vehicle_id=data.get("vehicle_id") or None,
        payment_mode=(data.get("payment_mode") or "cash").strip(),
        vendor_name=(data.get("vendor_name") or "").strip(),
        created_by=g.current_user.id,
    )
    db.session.add(exp)
    db.session.flush()
    log_audit("create_expense", "expense", exp.id, {"division": division, "category": category, "amount": amount})
    db.session.commit()
    return jsonify({"expense": exp.to_dict()}), 201


@finance_bp.get("/report.pdf")
@require_auth(permission="view_finance")
def export_pnl_pdf():
    start_dt = _parse_date(request.args.get("start_date"))
    end_dt = _parse_date(request.args.get("end_date"))
    pnl = compute_profit_and_loss(start_date=start_dt, end_date=end_dt)
    pdf_bytes = generate_pnl_pdf(pnl)
    return Response(
        pdf_bytes,
        mimetype="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="cocosmart_pnl_report.pdf"'},
    )


@finance_bp.get("/report.xlsx")
@require_auth(permission="view_finance")
def export_excel():
    pnl = compute_profit_and_loss()
    coco = [t.to_dict() for t in CoconutTransaction.query.order_by(CoconutTransaction.tx_date.desc()).all()]
    copra = [t.to_dict() for t in CopraTransaction.query.order_by(CopraTransaction.tx_date.desc()).all()]
    trips = [t.to_dict() for t in Trip.query.order_by(Trip.trip_date.desc()).all()]
    stocks = [s.to_dict() for s in ProductStock.query.order_by(ProductStock.id.asc()).all()]
    xlsx_bytes = generate_excel_report(pnl, coco, copra, trips, stocks)
    return Response(
        xlsx_bytes,
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="cocosmart_business_report.xlsx"'},
    )


@finance_bp.post("/what-if")
@require_auth(permission="view_finance")
def what_if_simulator():
    data = request.get_json(silent=True) or {}
    try:
        res = simulate_what_if_profit(data)
        return jsonify(res)
    except (TypeError, ValueError) as e:
        return jsonify({"error": f"Invalid simulation parameter: {str(e)}"}), 400


@finance_bp.get("/payment-intelligence")
@require_auth(permission="view_finance")
def payment_intelligence():
    return jsonify(analyze_customer_payments())


@finance_bp.post("/payment-reminders")
@require_auth(permission="manage_finance")
def send_payment_reminder():
    data = request.get_json(silent=True) or {}
    party_id = data.get("party_id")
    party = db.session.get(Party, party_id)
    if not party:
        return jsonify({"error": "Customer party not found"}), 404
    channel = (data.get("channel") or "whatsapp").strip().lower()
    if channel not in ("whatsapp", "sms", "email", "call"):
        return jsonify({"error": "Invalid reminder channel"}), 400
    message = (data.get("message") or "").strip()
    if not message:
        return jsonify({"error": "Reminder message is required"}), 400
    amount_due = max(0.0, float(data.get("amount_due") or to_float(party.receivable_balance)))

    log_row = PaymentReminderLog(
        party_id=party.id,
        channel=channel,
        amount_due=Decimal(f"{amount_due:.2f}"),
        message=message,
        sent_by=g.current_user.id,
    )
    db.session.add(log_row)
    db.session.flush()
    log_audit("send_payment_reminder", "payment_reminder_log", log_row.id, {
        "party_id": party.id, "channel": channel, "amount_due": amount_due,
    })
    db.session.commit()
    return jsonify({"reminder": log_row.to_dict()}), 201
